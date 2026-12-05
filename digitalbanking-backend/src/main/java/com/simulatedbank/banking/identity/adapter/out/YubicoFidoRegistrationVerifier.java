package com.simulatedbank.banking.identity.adapter.out;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.identity.application.FidoProperties;
import com.simulatedbank.banking.identity.application.port.FidoRegistrationVerifier;
import com.yubico.webauthn.*;
import com.yubico.webauthn.data.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
@ConditionalOnProperty(name = "app.identity.fido.enabled", havingValue = "true")
public class YubicoFidoRegistrationVerifier implements FidoRegistrationVerifier {
    private final FidoProperties properties;
    private final ObjectMapper json;

    // Require the assertion verifier bean too: its constructor enforces the HTTP-localhost profile
    // restriction.
    public YubicoFidoRegistrationVerifier(
            FidoProperties properties,
            ObjectMapper json,
            YubicoFidoAssertionVerifier assertionVerifier) {
        this.properties = properties;
        this.json =
                json.copy()
                        .enable(JsonParser.Feature.STRICT_DUPLICATE_DETECTION)
                        .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    }

    private RelyingParty relyingParty(List<String> excluded) {
        CredentialRepository repository =
                new CredentialRepository() {
                    public Set<PublicKeyCredentialDescriptor> getCredentialIdsForUsername(
                            String value) {
                        var result = new HashSet<PublicKeyCredentialDescriptor>();
                        for (String id : excluded) {
                            try {
                                result.add(
                                        PublicKeyCredentialDescriptor.builder()
                                                .id(ByteArray.fromBase64Url(id))
                                                .build());
                            } catch (Exception invalid) {
                                throw new BankingBusinessException(
                                        ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
                            }
                        }
                        return result;
                    }

                    public Optional<ByteArray> getUserHandleForUsername(String value) {
                        return Optional.empty();
                    }

                    public Optional<String> getUsernameForUserHandle(ByteArray value) {
                        return Optional.empty();
                    }

                    public Optional<RegisteredCredential> lookup(ByteArray id, ByteArray handle) {
                        return Optional.empty();
                    }

                    public Set<RegisteredCredential> lookupAll(ByteArray id) {
                        return Set.of();
                    }
                };
        return RelyingParty.builder()
                .identity(
                        RelyingPartyIdentity.builder()
                                .id(properties.rpId())
                                .name("Digital Banking")
                                .build())
                .credentialRepository(repository)
                .origins(properties.allowedOrigins())
                .allowOriginPort(false)
                .allowOriginSubdomain(false)
                .preferredPubkeyParams(
                        List.of(
                                PublicKeyCredentialParameters.ES256,
                                PublicKeyCredentialParameters.RS256,
                                PublicKeyCredentialParameters.EdDSA))
                .attestationConveyancePreference(AttestationConveyancePreference.NONE)
                .build();
    }

    public Options begin(String handle, List<String> excluded) {
        try {
            var options =
                    relyingParty(excluded)
                            .startRegistration(
                                    StartRegistrationOptions.builder()
                                            .user(
                                                    UserIdentity.builder()
                                                            .name(handle)
                                                            .displayName("Thiết bị ngân hàng")
                                                            .id(ByteArray.fromBase64Url(handle))
                                                            .build())
                                            .authenticatorSelection(
                                                    AuthenticatorSelectionCriteria.builder()
                                                            .userVerification(
                                                                    UserVerificationRequirement
                                                                            .REQUIRED)
                                                            .residentKey(
                                                                    ResidentKeyRequirement
                                                                            .PREFERRED)
                                                            .build())
                                            .timeout(120000L)
                                            .build());
            return new Options(options.toJson(), options.toCredentialsCreateJson());
        } catch (Exception failure) {
            throw new BankingBusinessException(ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
        }
    }

    public Verified finish(String stored, String credential) {
        try {
            var root = json.readTree(credential);
            var clientData =
                    json.readTree(
                            Base64.getUrlDecoder()
                                    .decode(root.path("response").path("clientDataJSON").asText()));
            var cross = clientData.get("crossOrigin");
            if (!clientData.isObject()
                    || (cross != null && (!cross.isBoolean() || cross.booleanValue())))
                throw new IllegalArgumentException();
            var options = PublicKeyCredentialCreationOptions.fromJson(stored);
            var result =
                    relyingParty(List.of())
                            .finishRegistration(
                                    FinishRegistrationOptions.builder()
                                            .request(options)
                                            .response(
                                                    PublicKeyCredential
                                                            .parseRegistrationResponseJson(
                                                                    credential))
                                            .build());
            if (!result.isUserVerified() || result.getKeyId().getId().size() > 191)
                throw new IllegalArgumentException();
            return new Verified(
                    result.getKeyId().getId().getBase64Url(),
                    result.getPublicKeyCose().getBase64Url(),
                    options.getUser().getId().getBase64Url(),
                    result.getSignatureCount());
        } catch (Exception failure) {
            throw new BankingBusinessException(ErrorCode.AUTH_DEVICE_NOT_TRUSTED);
        }
    }
}
