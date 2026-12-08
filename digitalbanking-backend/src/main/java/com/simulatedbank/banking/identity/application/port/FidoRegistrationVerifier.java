package com.simulatedbank.banking.identity.application.port;

import java.util.List;

public interface FidoRegistrationVerifier {
    record Options(String stored, String browser) {
        @Override
        public String toString() {
            return "Options[redacted]";
        }
    }

    record Verified(String credentialId, String publicKeyCose, String userHandle, long counter) {
        @Override
        public String toString() {
            return "Verified[redacted]";
        }
    }

    Options begin(String opaqueHandle, List<String> excludedCredentials);

    Verified finish(String storedOptions, String credentialJson);
}
