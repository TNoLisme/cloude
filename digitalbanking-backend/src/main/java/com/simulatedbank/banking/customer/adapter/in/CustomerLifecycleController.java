package com.simulatedbank.banking.customer.adapter.in;

import com.simulatedbank.banking.customer.api.CustomerLifecycle;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnProperty(name = "app.customer.enabled", havingValue = "true", matchIfMissing = true)
public class CustomerLifecycleController {
    private final CustomerLifecycle lifecycle;

    public CustomerLifecycleController(CustomerLifecycle lifecycle) {
        this.lifecycle = lifecycle;
    }

    @PostMapping("/api/v1/admin/customers/{id}/activate")
    public ResponseEntity<Void> activate(@PathVariable long id) {
        lifecycle.activate(id);
        return ResponseEntity.noContent().build();
    }
}
