package com.simulatedbank.banking.audit.application.port;

import java.util.List;

public interface ArchiveStorage {
    RetentionStore.Archived write(long afterId, List<RetentionStore.Row> rows);

    void verify(RetentionStore.Archived archive);
}
