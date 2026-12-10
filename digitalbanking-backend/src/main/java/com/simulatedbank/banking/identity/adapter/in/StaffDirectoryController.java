package com.simulatedbank.banking.identity.adapter.in;

import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.identity.application.StaffDirectoryService;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
public class StaffDirectoryController {
    private final StaffDirectoryService directory;

    public StaffDirectoryController(StaffDirectoryService directory) {
        this.directory = directory;
    }

    @GetMapping("/api/v1/admin/users")
    public StaffDirectoryService.Page list(
            @RequestParam(defaultValue = "0") String after,
            @RequestParam(defaultValue = "20") int size) {
        final long cursor;
        try {
            if (!after.matches("0|[1-9][0-9]{0,18}")) throw new NumberFormatException();
            cursor = Long.parseLong(after);
        } catch (NumberFormatException invalid) {
            throw new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
        }
        return directory.list(cursor, size);
    }
}
