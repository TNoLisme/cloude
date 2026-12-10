package com.simulatedbank.banking.identity.adapter.in;

import com.simulatedbank.banking.identity.application.FidoProperties;
import com.simulatedbank.banking.identity.application.TrustedDeviceService;
import com.simulatedbank.banking.identity.application.port.TrustedDeviceStore;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@Validated
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
public class TrustedDeviceController {
    private final TrustedDeviceService service;
    private final FidoProperties properties;

    public TrustedDeviceController(TrustedDeviceService service, FidoProperties properties) {
        this.service = service;
        this.properties = properties;
    }

    public record Name(
            @NotBlank @Size(max = 100) @Pattern(regexp = "[^\\p{Cntrl}]+") String deviceName) {
        @Override
        public String toString() {
            return "DeviceName[redacted]";
        }
    }

    public record Proof(
            @NotBlank @Pattern(regexp = IdentityRequestValidation.UUID_REGEX) String registrationId,
            @NotBlank @Size(max = 32768) String credentialJson) {
        @Override
        public String toString() {
            return "Proof[redacted]";
        }
    }

    @GetMapping("/api/v1/auth/capabilities")
    public ResponseEntity<?> capabilities() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(Map.of("webauthn", properties.enabled()));
    }

    @GetMapping("/api/v1/auth/devices")
    public List<TrustedDeviceStore.Device> devices() {
        return service.list();
    }

    @PostMapping("/api/v1/auth/devices/registration/options")
    public TrustedDeviceService.Begun begin(@Valid @RequestBody Name body) {
        return service.begin(body.deviceName().trim());
    }

    @PostMapping("/api/v1/auth/devices/registration/verify")
    public Map<String, String> finish(@Valid @RequestBody Proof body) {
        return Map.of("deviceRef", service.finish(body.registrationId(), body.credentialJson()));
    }

    @PostMapping("/api/v1/auth/devices/{ref}/revoke")
    public ResponseEntity<Void> revoke(
            @PathVariable @Pattern(regexp = IdentityRequestValidation.UUID_REGEX) String ref) {
        service.revoke(ref);
        return ResponseEntity.noContent().build();
    }
}
