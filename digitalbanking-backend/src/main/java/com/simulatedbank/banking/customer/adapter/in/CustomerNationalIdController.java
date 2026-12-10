package com.simulatedbank.banking.customer.adapter.in;

import com.simulatedbank.banking.customer.application.CustomerNationalIdService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/customers/me/national-id")
@ConditionalOnProperty(
        name = {"app.customer.enabled", "app.audit.enabled"},
        havingValue = "true",
        matchIfMissing = true)
public class CustomerNationalIdController {
    private final CustomerNationalIdService service;

    public CustomerNationalIdController(CustomerNationalIdService service) {
        this.service = service;
    }

    public record Replacement(@NotBlank @Pattern(regexp = "[0-9]{12}") String nationalId) {
        @Override
        public String toString() {
            return "NationalIdReplacement[redacted]";
        }
    }

    @GetMapping
    public CustomerNationalIdService.View read() {
        return service.read();
    }

    @PostMapping
    public CustomerNationalIdService.View replace(@Valid @RequestBody Replacement body) {
        return service.replace(body.nationalId());
    }
}
