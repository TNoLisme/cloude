package com.simulatedbank.banking.common.config;

import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.core.util.Yaml31;
import java.io.IOException;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Publish the versioned source contract instead of MVC's inferred OpenAPI metadata. */
@Profile("local & !demo")
@RestController
public class OpenApiContractController {

    private final Resource source = new ClassPathResource("contracts/digital-banking-v1.yaml");
    private final JsonNode contract;

    public OpenApiContractController() throws IOException {
        try (var input = source.getInputStream()) {
            contract = Yaml31.mapper().readTree(input);
        }
    }

    @GetMapping(value = "/v3/api-docs", produces = "application/json")
    public JsonNode json() {
        return contract;
    }

    @GetMapping(value = "/v3/api-docs.yaml", produces = "application/yaml")
    public Resource yaml() {
        return source;
    }
}
