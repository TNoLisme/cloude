package com.simulatedbank.banking.audit.adapter.out;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.audit.application.port.*;
import com.simulatedbank.banking.common.crypto.HmacService;
import com.simulatedbank.banking.common.crypto.JcsCanonicalizer;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.*;
import java.util.*;

import javax.crypto.*;
import javax.crypto.spec.*;

/**
 * Dedicated keys and an operator-owned external volume; files contain only encrypted audit
 * snapshots.
 */
@Component
@ConditionalOnProperty(name = "app.audit.retention.archive.enabled", havingValue = "true")
public class EncryptedFileArchiveStorage implements ArchiveStorage {
    private final Path root;
    private final byte[] encryptionKey, signingKey;
    private final String encryptionKeyId, signingKeyId;
    private final ObjectMapper json;
    private final JcsCanonicalizer canonicalizer;

    public EncryptedFileArchiveStorage(
            @Value("${app.audit.retention.archive.directory}") String directory,
            @Value("${app.audit.retention.archive.encryption-key}") String encryption,
            @Value("${app.audit.retention.archive.signing-key}") String signing,
            @Value("${app.audit.retention.archive.encryption-key-id}") String encryptionKeyId,
            @Value("${app.audit.retention.archive.signing-key-id}") String signingKeyId,
            ObjectMapper json,
            JcsCanonicalizer canonicalizer) {
        try {
            Path configured = Path.of(directory).normalize();
            if (!configured.isAbsolute()
                    || !Files.isDirectory(configured, LinkOption.NOFOLLOW_LINKS)
                    || !configured.equals(configured.toRealPath()))
                throw new IllegalArgumentException();
            var mode = Files.getPosixFilePermissions(configured);
            if (mode.stream()
                    .anyMatch(p -> p.name().startsWith("GROUP_") || p.name().startsWith("OTHERS_")))
                throw new IllegalArgumentException();
            this.root = configured;
            this.encryptionKey = Base64.getDecoder().decode(encryption);
            this.signingKey = Base64.getDecoder().decode(signing);
            if (this.encryptionKey.length != 32
                    || this.signingKey.length != 32
                    || MessageDigest.isEqual(this.encryptionKey, this.signingKey)
                    || !encryptionKeyId.matches("[A-Za-z0-9._-]{1,64}")
                    || !signingKeyId.matches("[A-Za-z0-9._-]{1,64}"))
                throw new IllegalArgumentException();
            this.encryptionKeyId = encryptionKeyId;
            this.signingKeyId = signingKeyId;
            this.json = json;
            this.canonicalizer = canonicalizer;
        } catch (Exception failure) {
            throw new IllegalArgumentException(
                    "Archive requires a private real directory and independent 256-bit keys with"
                        + " key IDs");
        }
    }

    public RetentionStore.Archived write(long after, List<RetentionStore.Row> rows) {
        try {
            if (rows.isEmpty() || rows.size() > 1000) throw new IllegalArgumentException();
            String id = UUID.randomUUID().toString();
            byte[] clear =
                    ("["
                                    + String.join(
                                            ",",
                                            rows.stream().map(RetentionStore.Row::json).toList())
                                    + "]")
                            .getBytes(StandardCharsets.UTF_8);
            if (clear.length > 67108864) throw new IllegalArgumentException();
            byte[] iv = new byte[12];
            new SecureRandom().nextBytes(iv);
            byte[] cipher = crypt(Cipher.ENCRYPT_MODE, clear, iv, id);
            Map<String, Object> manifest = new TreeMap<>();
            manifest.put("version", 1);
            manifest.put("archiveId", id);
            manifest.put("afterAuditId", Long.toString(after));
            manifest.put("throughAuditId", Long.toString(rows.getLast().id()));
            manifest.put("throughRecordHash", rows.getLast().hash());
            manifest.put("rowCount", rows.size());
            manifest.put("fileHash", HmacService.sha256Hex(cipher));
            manifest.put("plaintextHash", HmacService.sha256Hex(clear));
            manifest.put("encryptionKeyId", encryptionKeyId);
            manifest.put("signingKeyId", signingKeyId);
            manifest.put("iv", Base64.getUrlEncoder().withoutPadding().encodeToString(iv));
            manifest.put("signature", sign(canonical(manifest)));
            String encoded = new String(canonical(manifest), StandardCharsets.UTF_8);
            put(id + ".bin", cipher);
            put(id + ".json", encoded.getBytes(StandardCharsets.UTF_8));
            var result =
                    new RetentionStore.Archived(
                            id,
                            after,
                            rows.getLast().id(),
                            rows.getLast().hash(),
                            rows.size(),
                            HmacService.sha256Hex(cipher),
                            encoded);
            verify(result);
            Arrays.fill(clear, (byte) 0);
            return result;
        } catch (Exception failure) {
            throw new IllegalStateException("Archive write or read-back verification failed");
        }
    }

    public void verify(RetentionStore.Archived a) {
        try {
            UUID.fromString(a.id());
            byte[] encoded = read(a.id() + ".json", 8192);
            if (!MessageDigest.isEqual(encoded, a.manifest().getBytes(StandardCharsets.UTF_8)))
                throw new IllegalArgumentException();
            var m =
                    json.readValue(
                            encoded,
                            new com.fasterxml.jackson.core.type.TypeReference<
                                    TreeMap<String, Object>>() {});
            Object signature = m.remove("signature");
            if (!(signature instanceof String s)
                    || !MessageDigest.isEqual(
                            s.getBytes(StandardCharsets.US_ASCII),
                            sign(canonical(m)).getBytes(StandardCharsets.US_ASCII))
                    || !encryptionKeyId.equals(m.get("encryptionKeyId"))
                    || !signingKeyId.equals(m.get("signingKeyId"))
                    || !a.id().equals(m.get("archiveId"))
                    || !Long.toString(a.afterId()).equals(m.get("afterAuditId"))
                    || !Long.toString(a.throughId()).equals(m.get("throughAuditId"))
                    || !a.throughHash().equals(m.get("throughRecordHash"))
                    || !Integer.valueOf(a.count()).equals(m.get("rowCount")))
                throw new IllegalArgumentException();
            byte[] cipher = read(a.id() + ".bin", 67108880);
            String hash = HmacService.sha256Hex(cipher);
            if (!hash.equals(a.fileHash()) || !hash.equals(m.get("fileHash")))
                throw new IllegalArgumentException();
            byte[] clear =
                    crypt(
                            Cipher.DECRYPT_MODE,
                            cipher,
                            Base64.getUrlDecoder().decode((String) m.get("iv")),
                            a.id());
            if (!HmacService.sha256Hex(clear).equals(m.get("plaintextHash")))
                throw new IllegalArgumentException();
            Arrays.fill(clear, (byte) 0);
        } catch (Exception failure) {
            throw new IllegalStateException("Archive integrity verification failed");
        }
    }

    private byte[] crypt(int mode, byte[] data, byte[] iv, String id) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(mode, new SecretKeySpec(encryptionKey, "AES"), new GCMParameterSpec(128, iv));
        c.updateAAD(id.getBytes(StandardCharsets.US_ASCII));
        return c.doFinal(data);
    }

    private byte[] canonical(Map<String, Object> data) throws Exception {
        return canonicalizer.canonicalize(json.writeValueAsString(data));
    }

    private String sign(byte[] data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(signingKey, "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(data));
    }

    private void put(String name, byte[] data) throws Exception {
        Path file = root.resolve(name);
        Files.createFile(
                file,
                PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rw-------")));
        try (var channel = java.nio.channels.FileChannel.open(file, StandardOpenOption.WRITE)) {
            var buffer = java.nio.ByteBuffer.wrap(data);
            while (buffer.hasRemaining()) channel.write(buffer);
            channel.force(true);
        }
    }

    private byte[] read(String name, int bound) throws Exception {
        Path file = root.resolve(name);
        if (Files.isSymbolicLink(file)
                || !Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)
                || Files.size(file) > bound) throw new IllegalArgumentException();
        return Files.readAllBytes(file);
    }
}
