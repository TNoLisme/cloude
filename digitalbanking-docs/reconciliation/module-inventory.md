# Giao tiếp module theo source

> Sinh từ source main `9c52b055`, ngày 12/12/2026. Nguồn: Java imports và provider API trong src/main/java.
> Tái tạo: `python3 digitalbanking-docs/reconciliation/generate_inventories.py`; kiểm tra: thêm `--check`.

11 domain package hiện hành: account, admin, audit, customer, fraud, identity, ledger, limit, notification, recipient, transfer. `common` cung cấp nền tảng; `bootstrap` là composition. Danh sách “11 module” cũ tính common nhưng chưa có recipient là kế hoạch lịch sử. `transfercandidate` vẫn là package runtime được import tường minh; tên candidate không có nghĩa là chưa ghép.

## account

### AccountBalance

[AccountBalance.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountBalance.java)

```java
throw new IllegalArgumentException("source and destination accounts must differ");
throw new IllegalArgumentException("balanceAfter is required only when debit is applied");
LockedAccounts lockTransferAccounts(long sourceAccountId, long destinationAccountId);
Optional<LockedAccounts> findAndLockTransferAccounts(long sourceAccountId, long destinationAccountId);
DebitResult debitConditional(long sourceAccountId, BigDecimal amount);
CreditResult credit(long destinationAccountId, BigDecimal amount);
Optional<CreditResult> creditUnderSavepoint(long destinationAccountId, BigDecimal amount);
```

Import tường minh: [TransferSettlementAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementAdapter.java), [TransferSettlementHandoff.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementHandoff.java), [JdbcAccountTransferEvidence.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/JdbcAccountTransferEvidence.java), [AccountTransferEvidence.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountTransferEvidence.java), [AccountBalanceService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountBalanceService.java), [AccountLockService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountLockService.java), [TransferSettlementIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferSettlementIntegrationConfiguration.java).

### AccountContractChecks

[AccountContractChecks.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountContractChecks.java)

```java
throw new IllegalArgumentException(name + " must be positive");
throw new IllegalArgumentException("currency must be VND");
throw new IllegalArgumentException("account number must be masked as **** **** <last4>");
throw new IllegalArgumentException(name + " must not be negative");
requireMoneyShape(value, name);
throw new IllegalArgumentException("correlationId must match 07 §2 trace pattern");
throw new IllegalArgumentException(name + " must fit NUMERIC(19,2)");
```

Import tường minh: không có ngoài file khai báo.

### AccountQuery

[AccountQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountQuery.java)

```java
return new AccountViewQuery(accountId, customerId, correlationId);
return new AccountViewQuery(accountId, null, correlationId);
Optional<AccountSnapshot> findAccount(long accountId);
Optional<AccountSnapshot> resolveDestination(String accountNumber);
AccountView getAccountView(AccountViewQuery query);
void assertOwnership(long accountId, long customerId, String correlationId);
```

Import tường minh: [LimitCustomerService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitCustomerService.java), [LimitConfigMutationService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitConfigMutationService.java), [RecipientResolveService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/application/RecipientResolveService.java), [TransferSettlementAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementAdapter.java), [TransferSettlementHandoff.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementHandoff.java), [TransferCreateAdapters.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferCreateAdapters.java), [JdbcTransferRead.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/persistence/JdbcTransferRead.java), [AccountHttpSupport.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/in/AccountHttpSupport.java), [AccountController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/in/AccountController.java), [AccountViewMapper.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountViewMapper.java), [AccountQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountQueryService.java), [AccountAccessService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountAccessService.java), [AccountLockService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountLockService.java), [TransferCreateIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferCreateIntegrationConfiguration.java), [TransactionHistoryController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransactionHistoryController.java), [TransferRuntimeConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRuntimeConfiguration.java), [TransferRiskAssessment.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRiskAssessment.java), [TransferSettlementIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferSettlementIntegrationConfiguration.java), [TransferAdvisoryConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferAdvisoryConfiguration.java).

### AccountStatusCommand

[AccountStatusCommand.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountStatusCommand.java)

```java
Snapshot snapshot(long accountId);
Changed apply(Approved command);
```

Import tường minh: [AccountStatusProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/AccountStatusProposalService.java), [JdbcAccountStatusStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/JdbcAccountStatusStore.java), [AccountStatusService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountStatusService.java).

### AccountTransferEvidence

[AccountTransferEvidence.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/api/AccountTransferEvidence.java)

```java
void recordMovement(Movement movement);
Optional<Movement> findMovement(long transferId);
```

Import tường minh: [TransferSettlementAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementAdapter.java), [TransferSettlementHandoff.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementHandoff.java), [JdbcAccountTransferEvidence.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/JdbcAccountTransferEvidence.java), [TransferSettlementIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferSettlementIntegrationConfiguration.java).

## admin

Không có package `.api` provider công khai tại mốc này; xem adapter/application của module.

## audit

### AccessDeniedAudit

[AccessDeniedAudit.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AccessDeniedAudit.java)

```java
void record(Event event);
```

Import tường minh: [LimitSecurityDenialReporter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitSecurityDenialReporter.java), [AccessDeniedAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AccessDeniedAuditAdapter.java).

### AuditAction

[AuditAction.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditAction.java)

```java
AUTH_LOGIN_SUCCESS(AuditClass.C2), AUTH_DEVICE_REGISTERED(AuditClass.C2), AUTH_DEVICE_REVOKED(AuditClass.C2), AUTH_LOGIN_FAILED(AuditClass.C3), AUTH_ACCOUNT_LOCKED(AuditClass.C3), AUTH_SESSION_LOGOUT(AuditClass.C3), AUTH_CHALLENGE_CREATED(AuditClass.C2), AUTH_CHALLENGE_RESENT(AuditClass.C2), AUTH_CHALLENGE_LOCKED(AuditClass.C3), AUTH_STEP_UP_VERIFIED(AuditClass.C2), AUTH_STEP_UP_FAILED(AuditClass.C3), TRANSFER_CREATED(AuditClass.C1), TRANSFER_COMPLETED(AuditClass.C1), TRANSFER_FAILED(AuditClass.C1), TRANSFER_RECONCILED(AuditClass.C1), SECURITY_IDEMPOTENCY_CONFLICT(AuditClass.C3), LIMIT_CHANGE_REQUESTED(AuditClass.C2), LIMIT_CHANGE_APPROVED(AuditClass.C2), LIMIT_CHANGE_REJECTED(AuditClass.C2), LIMIT_DEFAULT_PROVISIONED(AuditClass.C2), ROLE_CHANGE_REQUESTED(AuditClass.C2), ROLE_CHANGE_APPROVED(AuditClass.C2), ROLE_CHANGE_REJECTED(AuditClass.C2), ACCOUNT_STATUS_CHANGED(AuditClass.C2), ACCOUNT_STATUS_REQUESTED(AuditClass.C2), ACCOUNT_STATUS_APPROVED(AuditClass.C2), ACCOUNT_STATUS_REJECTED(AuditClass.C2), CUSTOMER_STATUS_CHANGED(AuditClass.C2), CUSTOMER_NATIONAL_ID_CHANGED(AuditClass.C2), FRAUD_FLAG_CREATED(AuditClass.C2), FRAUD_FLAG_REVIEWED(AuditClass.C2), FRAUD_ENGINE_ERROR(AuditClass.C4), RETENTION_HOLD_REQUESTED(AuditClass.C2), RETENTION_HOLD_APPROVED(AuditClass.C2), RETENTION_HOLD_REJECTED(AuditClass.C2), LEGAL_HOLD_PLACED(AuditClass.C2), LEGAL_HOLD_RELEASED(AuditClass.C2), RETENTION_POLICY_CHANGED(AuditClass.C2), RETENTION_ARCHIVED(AuditClass.C2), RETENTION_PURGED(AuditClass.C2), AUDIT_EXPORTED(AuditClass.C2), SECURITY_ACCESS_DENIED(AuditClass.C3);
```

Import tường minh: [SecurityLogAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/SecurityLogAuditAdapter.java), [FraudFlagController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java), [DurableAdminAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/DurableAdminAuditAdapter.java), [TransferAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferAuditAdapter.java), [AccessDeniedAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AccessDeniedAuditAdapter.java), [ReadAccessDeniedAuditListener.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/ReadAccessDeniedAuditListener.java), [AuditController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java), [AuditModuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditModuleService.java), [AuditEventValidator.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditEventValidator.java), [ValidatedAuditEvent.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/domain/ValidatedAuditEvent.java), [LocalQaHistoryFixture.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaHistoryFixture.java).

### AuditActorType

[AuditActorType.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditActorType.java)

Import tường minh: [SecurityLogAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/SecurityLogAuditAdapter.java), [FraudFlagController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java), [DurableAdminAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/DurableAdminAuditAdapter.java), [TransferAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferAuditAdapter.java), [AccessDeniedAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AccessDeniedAuditAdapter.java), [ReadAccessDeniedAuditListener.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/ReadAccessDeniedAuditListener.java), [AuditController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java), [AuditEventValidator.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditEventValidator.java), [ValidatedAuditEvent.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/domain/ValidatedAuditEvent.java), [LocalQaHistoryFixture.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaHistoryFixture.java).

### AuditClass

[AuditClass.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditClass.java)

Import tường minh: [AuditModuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditModuleService.java).

### AuditEvent

[AuditEvent.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditEvent.java)

Import tường minh: [SecurityLogAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/SecurityLogAuditAdapter.java), [FraudFlagController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java), [DurableAdminAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/DurableAdminAuditAdapter.java), [AccessDeniedAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AccessDeniedAuditAdapter.java), [ReadAccessDeniedAuditListener.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/ReadAccessDeniedAuditListener.java), [AuditController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java), [AuditModuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditModuleService.java), [AuditEventValidator.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditEventValidator.java), [LocalQaHistoryFixture.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaHistoryFixture.java).

### AuditModuleApi

[AuditModuleApi.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditModuleApi.java)

```java
AuditRecordRef recordInTransaction(AuditEvent event);
Optional<AuditRecordRef> recordStandalone(AuditEvent event);
```

Import tường minh: [SecurityLogAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/SecurityLogAuditAdapter.java), [FraudFlagController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java), [DurableAdminAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/DurableAdminAuditAdapter.java), [TransferAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferAuditAdapter.java), [AccessDeniedAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AccessDeniedAuditAdapter.java), [ReadAccessDeniedAuditListener.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/ReadAccessDeniedAuditListener.java), [AuditController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java), [AuditModuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditModuleService.java), [TransferCreateIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferCreateIntegrationConfiguration.java), [LocalQaHistoryFixture.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaHistoryFixture.java), [LocalQaSeed.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaSeed.java).

### AuditOutcome

[AuditOutcome.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditOutcome.java)

Import tường minh: [SecurityLogAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/SecurityLogAuditAdapter.java), [FraudFlagController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java), [DurableAdminAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/out/DurableAdminAuditAdapter.java), [TransferAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferAuditAdapter.java), [AccessDeniedAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AccessDeniedAuditAdapter.java), [ReadAccessDeniedAuditListener.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/ReadAccessDeniedAuditListener.java), [AuditController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java), [AuditEventValidator.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditEventValidator.java), [ValidatedAuditEvent.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/domain/ValidatedAuditEvent.java), [LocalQaHistoryFixture.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/qafixture/LocalQaHistoryFixture.java).

### AuditRecordRef

[AuditRecordRef.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/AuditRecordRef.java)

```java
throw new IllegalArgumentException("auditId must be positive");
throw new IllegalArgumentException("recordHash must be lowercase SHA-256 hex");
```

Import tường minh: [TransferAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferAuditAdapter.java), [JdbcAuditWriter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/JdbcAuditWriter.java), [AuditModuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditModuleService.java), [AuditChainWriter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/AuditChainWriter.java).

### RetentionHoldCommand

[RetentionHoldCommand.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/RetentionHoldCommand.java)

```java
Hold read(String holdId);
AuditEvent apply(Approved command);
```

Import tường minh: [RetentionHoldProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/RetentionHoldProposalService.java), [JdbcRetentionStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/JdbcRetentionStore.java), [RetentionStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/port/RetentionStore.java).

### TransferAuditEvidence

[TransferAuditEvidence.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/api/TransferAuditEvidence.java)

```java
List<Completion> findCompletions(String reference);
```

Import tường minh: [TransferRecoveryAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferRecoveryAdapter.java), [TransferSettlementHandoff.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementHandoff.java), [JdbcTransferAuditEvidence.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/out/JdbcTransferAuditEvidence.java), [TransferSettlementIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferSettlementIntegrationConfiguration.java).

Consumer dùng wildcard (cần đọc body để xác định type thực dùng): [TrustedDeviceService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/TrustedDeviceService.java), [DefaultLimitProvisioner.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/DefaultLimitProvisioner.java), [RetentionArchiveService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/RetentionArchiveService.java), [RetentionHoldService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/application/RetentionHoldService.java), [CustomerNationalIdService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerNationalIdService.java), [CustomerLifecycleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerLifecycleService.java).

## common

Không có package `.api` provider công khai tại mốc này; xem adapter/application của module.

## customer

### CustomerActivationPolicy

[CustomerActivationPolicy.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/CustomerActivationPolicy.java)

```java
void lock(long customerId);
void ensureDefaults(long customerId);
```

Import tường minh: [DefaultLimitProvisioner.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/DefaultLimitProvisioner.java), [CustomerLifecycleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerLifecycleService.java), [CustomerPiiService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerPiiService.java).

### CustomerDeliveryContact

[CustomerDeliveryContact.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/CustomerDeliveryContact.java)

```java
Result forOtpUser(long userId);
Result forTransferOutcome(long customerId);
```

Import tường minh: [NotificationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/configuration/NotificationConfiguration.java), [HttpSmsGateway.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/adapter/out/HttpSmsGateway.java), [JdbcCustomerDeliveryContact.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/out/JdbcCustomerDeliveryContact.java).

### CustomerLifecycle

[CustomerLifecycle.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/CustomerLifecycle.java)

```java
void activate(long customerId);
```

Import tường minh: [CustomerLifecycleController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerLifecycleController.java), [CustomerLifecycleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerLifecycleService.java).

### CustomerQuery

[CustomerQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/CustomerQuery.java)

```java
Optional<CustomerIdentity> findByUserId(long userId);
Optional<CustomerIdentity> findByCustomerId(long customerId);
```

Import tường minh: [SessionCustomerBinding.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/SessionCustomerBinding.java), [LimitConfigMutationService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitConfigMutationService.java), [RecipientResolveService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/application/RecipientResolveService.java), [TransferCreateAdapters.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferCreateAdapters.java), [AccountSecurityLogAuditAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/out/AccountSecurityLogAuditAdapter.java), [AccountAccessService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/application/AccountAccessService.java), [CustomerProfileService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerProfileService.java), [CustomerQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerQueryService.java), [TransferCreateIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferCreateIntegrationConfiguration.java).

### RecipientNameQuery

[RecipientNameQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/api/RecipientNameQuery.java)

```java
Optional<RecipientName> findActiveRecipientName(long customerId);
throw new IllegalArgumentException("Invalid recipient name");
```

Import tường minh: [RecipientResolveService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/application/RecipientResolveService.java), [CustomerRecipientNameService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/application/CustomerRecipientNameService.java).

## fraud

### AdvisoryAssessmentTracePort

[AdvisoryAssessmentTracePort.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/AdvisoryAssessmentTracePort.java)

```java
void recordAsync(TraceRecord record);
this(draftId, evaluationPhase, customerId, actorUserId, sourceAccountId, destinationAccountId, destinationSameCustomer, amount, currency, purposeCategory, featureVersion, featureSnapshot, ruleStatus, ruleReasons, rulePolicyVersion, rulePolicySnapshot, classifierStatus, classifierModel, promptVersion, classifierConfigVersion, classifierThreshold, classifierHttpStatus, classifierScore, ruleDurationMs, classifierDurationMs, totalDurationMs, finalStatus, contributingSources, correlationId, requestId, assessedAt, null, null, null);
```

Import tường minh: [JdbcAdvisoryAssessmentRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/JdbcAdvisoryAssessmentRepository.java), [TransferRiskAssessment.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRiskAssessment.java).

### AdvisoryThresholdQuery

[AdvisoryThresholdQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/AdvisoryThresholdQuery.java)

```java
OptionalDouble activeThreshold(String configCode, Instant at);
throw new IllegalArgumentException("Invalid advisory classifier config");
throw new IllegalArgumentException("Invalid dual advisory classifier config");
throw new IllegalArgumentException("Invalid advisory rule policy");
```

Import tường minh: [FraudAdvisoryConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/config/FraudAdvisoryConfiguration.java), [JdbcAdvisoryThresholdQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/JdbcAdvisoryThresholdQuery.java), [PreTransferRuleScorer.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/PreTransferRuleScorer.java).

### FraudEvaluation

[FraudEvaluation.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/FraudEvaluation.java)

```java
void verifyReady();
Decision evaluateTransfer(Facts facts);
throw new IllegalArgumentException("Invalid durable Fraud facts");
throw new IllegalArgumentException("Invalid Fraud decision");
```

Import tường minh: [JdbcFraudEvaluation.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/JdbcFraudEvaluation.java), [TransferFraudAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferFraudAdapter.java), [TransferSettlementIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferSettlementIntegrationConfiguration.java).

### FraudFlagSummaryQuery

[FraudFlagSummaryQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/FraudFlagSummaryQuery.java)

```java
List<Flag> findByTransfer(long transferId);
```

Import tường minh: [JdbcFraudFlagSummaryQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/out/JdbcFraudFlagSummaryQuery.java), [TransferRuntimeConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRuntimeConfiguration.java).

### PreTransferAdvisory

[PreTransferAdvisory.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/PreTransferAdvisory.java)

```java
DetailedResult assessDetailed(Features features, Duration remaining, boolean includeClassifier);
Optional<ScenarioDecision> evaluateScenario(ScenarioFacts facts, ScenarioConfig config);
DetailedResult crossCheck(Features features, Status ruleStatus, List<Reason> ruleReasons, ScenarioContext scenario, Duration remaining);
return crossCheck(features, ruleStatus, ruleReasons, scenario, remaining);
throw new IllegalArgumentException("Invalid scenario policy");
this(amount, medianAmount, historyCount, recipientTransferCount, Context.unknown(), "UNKNOWN");
throw new IllegalArgumentException("Invalid advisory features");
this(sameCustomer, destinationAgeDays, transfersToRecipient24h, amountToRecipient24h, incomingCount24h, distinctSenders24h, incomingAmount24h, customerCount10m, customerAmount10m, distinctRecipients10m, historicalMaxCount10m, null);
throw new IllegalArgumentException("Invalid advisory context");
return new Context(null, null, null, null, null, null, null, null, null, null, null, null);
return new RecipientActivity( RECIPIENT_ACTIVITY_VERSION, false, RecipientBaselineStatus.UNAVAILABLE, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null);
this(ruleStatus, ruleReasons, rulePolicy, classifierStatus, classifierModel, promptVersion, classifierConfigVersion, classifierThreshold, null, classifierHttpStatus, ruleDurationMs, classifierDurationMs, totalDurationMs);
```

Import tường minh: [FraudAdvisoryConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/config/FraudAdvisoryConfiguration.java), [AdvisoryAssessmentController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/AdvisoryAssessmentController.java), [RecipientActivityMetrics.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/RecipientActivityMetrics.java), [PreTransferAdvisoryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/PreTransferAdvisoryService.java), [PreTransferRuleScorer.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/PreTransferRuleScorer.java), [AdvisoryClassifier.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/AdvisoryClassifier.java), [SystemOneAdvisoryClient.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/domain/SystemOneAdvisoryClient.java), [TransferRiskAssessment.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRiskAssessment.java), [TransferRiskAssessmentController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRiskAssessmentController.java), [TransferAdvisoryConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferAdvisoryConfiguration.java).

### RecipientActivityMetrics

[RecipientActivityMetrics.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/api/RecipientActivityMetrics.java)

```java
return new RecipientActivity( PreTransferAdvisory.RECIPIENT_ACTIVITY_VERSION, hasCurrent, RecipientBaselineStatus.UNAVAILABLE, null, extInCount, extInAmount, extInSenders, extOutCount, extOutAmount, extOutRecipients, sameInCount, sameOutCount, null, null, null, null, null, null, null, null, null, null);
return new RecipientActivity( PreTransferAdvisory.RECIPIENT_ACTIVITY_VERSION, hasCurrent, RecipientBaselineStatus.INSUFFICIENT_HISTORY, 0, extInCount, extInAmount, extInSenders, extOutCount, extOutAmount, extOutRecipients, sameInCount, sameOutCount, null, null, null, null, null, null, null, null, null, null);
return new RecipientActivity( PreTransferAdvisory.RECIPIENT_ACTIVITY_VERSION, hasCurrent, RecipientBaselineStatus.INSUFFICIENT_HISTORY, available, extInCount, extInAmount, extInSenders, extOutCount, extOutAmount, extOutRecipients, sameInCount, sameOutCount, inActive, outActive, null, null, null, null, null, null, null, null);
return new RecipientActivity( PreTransferAdvisory.RECIPIENT_ACTIVITY_VERSION, hasCurrent, RecipientBaselineStatus.AVAILABLE, available, extInCount, extInAmount, extInSenders, extOutCount, extOutAmount, extOutRecipients, sameInCount, sameOutCount, inActive, outActive, inCountMedian, inAmountMedian, outCountMedian, outAmountMedian, inCountRatio, inAmountRatio, outCountRatio, outAmountRatio);
```

Import tường minh: [TransferRiskAssessment.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRiskAssessment.java).

## identity

### IdentityRoleCommand

[IdentityRoleCommand.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/api/IdentityRoleCommand.java)

```java
RoleChangeResult applyApprovedRoleChange(ApprovedRoleChange command);
long getRoleAssignmentVersion(long targetUserId);
```

Import tường minh: [IdentityRoleCommandService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/IdentityRoleCommandService.java), [ApprovalDecisionService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalDecisionService.java), [ApprovalProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalProposalService.java).

### IdentityUserQuery

[IdentityUserQuery.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/api/IdentityUserQuery.java)

```java
Optional<String> findStaffDisplayName(long userId);
```

Import tường minh: [IdentityUserQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/IdentityUserQueryService.java), [AdminApprovalView.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/AdminApprovalView.java).

### StaffDirectory

[StaffDirectory.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/api/StaffDirectory.java)

```java
Optional<ActorSummary> findActor(long userId);
```

Import tường minh: không có ngoài file khai báo.

### StepUpChallengePort

[StepUpChallengePort.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/api/StepUpChallengePort.java)

```java
ChallengeView requestChallenge(ChallengeRequest request);
Optional<VerifiedChallenge> findVerifiedBindingIfPresent(TransferBinding binding);
ChallengeView requestTransferChallenge(TransferBinding binding, String correlationId);
ConsumedChallenge consumeTransferChallenge(TransferBinding binding, String challengeRef);
VerifiedChallenge verifyChallenge(VerifyCommand command);
ConsumedChallenge consumeVerified(ConsumeCommand command);
```

Import tường minh: [JdbcChallengeRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/out/JdbcChallengeRepository.java), [StepUpVerificationController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/StepUpVerificationController.java), [ChallengeRequiredResponse.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/ChallengeRequiredResponse.java), [OtpChallengeService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/OtpChallengeService.java), [ChallengeRepository.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/ChallengeRepository.java), [ApprovalStepUpService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalStepUpService.java), [AccountStatusProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/AccountStatusProposalService.java), [ApprovalProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalProposalService.java), [RetentionHoldProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/RetentionHoldProposalService.java), [TransferIdentityAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferIdentityAdapter.java), [TransferCreateIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferCreateIntegrationConfiguration.java).

## ledger

### LedgerPosting

[LedgerPosting.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/ledger/api/LedgerPosting.java)

```java
PostingRef postDoubleEntry(PostingCommand command);
List<EntryEvidence> findEvidence(long transferId);
```

Import tường minh: [LedgerPostingConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/ledger/config/LedgerPostingConfiguration.java), [LedgerPostingService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/ledger/application/LedgerPostingService.java), [TransferSettlementAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementAdapter.java), [TransferSettlementHandoff.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementHandoff.java), [TransferSettlementIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferSettlementIntegrationConfiguration.java).

## limit

### ApplicableLimits

[ApplicableLimits.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/ApplicableLimits.java)

Import tường minh: [LimitRuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitRuleService.java), [LimitEnforcementService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitEnforcementService.java).

### LimitChanges

[LimitChanges.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitChanges.java)

```java
void validateChange(BigDecimal perTransaction, BigDecimal daily, String currency, Instant effectiveFrom);
LimitConfiguration prepare(Proposal proposal);
LimitConfiguration approve(long approvalId, long checkerId);
LimitConfiguration approve(long approvalId, long checkerId, Integer expectedCurrentVersion);
LimitConfiguration reject(long approvalId, long checkerId);
```

Import tường minh: [LimitChangeService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitChangeService.java).

### LimitConfigMutationPort

[LimitConfigMutationPort.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitConfigMutationPort.java)

```java
long currentVersion(long customerId, Long accountId);
PendingChange reservePendingChange(LimitChangeRequest request);
ConfigApplied applyApprovedLimitChange(ApprovedLimitChange change);
RejectedLimitChange rejectPendingChange(long approvalId, long checkerUserId, String correlationId);
```

Import tường minh: [LimitConfigMutationService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitConfigMutationService.java), [ApprovalDecisionService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalDecisionService.java), [ApprovalProposalService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/ApprovalProposalService.java).

### LimitConfiguration

[LimitConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitConfiguration.java)

Import tường minh: [LimitPersistenceMapper.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/LimitPersistenceMapper.java), [LimitConfigEntity.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/LimitConfigEntity.java), [LimitJpaAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/LimitJpaAdapter.java), [LimitChangeService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitChangeService.java), [LimitEnforcementService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitEnforcementService.java), [TransferLimitService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/TransferLimitService.java), [LimitStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/port/LimitStore.java).

### LimitEnforcement

[LimitEnforcement.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitEnforcement.java)

```java
Check lockAndCheck(long customerId, long sourceAccountId, BigDecimal amount);
void recordCompleted(Check check);
LimitRules.CheckOutcome outcome();
Instant asOf();
LocalDate usageDate();
LimitUsage customerUsage();
LimitUsage accountUsage();
```

Import tường minh: [LimitEnforcementService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitEnforcementService.java).

### LimitRules

[LimitRules.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitRules.java)

```java
ApplicableLimits resolve(long customerId, long sourceAccountId, Instant asOf);
java.util.Optional<LimitConfiguration> current(long customerId, Long accountId, Instant asOf);
CheckOutcome checkPerTransaction(long customerId, long sourceAccountId, BigDecimal amount, Instant asOf);
```

Import tường minh: [LimitRuleService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitRuleService.java), [LimitEnforcementService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitEnforcementService.java), [ApprovalQueryService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/application/query/ApprovalQueryService.java).

### LimitUsage

[LimitUsage.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/LimitUsage.java)

Import tường minh: [LimitPersistenceMapper.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/LimitPersistenceMapper.java), [LimitJpaAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/LimitJpaAdapter.java), [LimitEnforcementService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/LimitEnforcementService.java), [TransferLimitService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/TransferLimitService.java), [LimitStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/port/LimitStore.java).

### TransferLimits

[TransferLimits.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/api/TransferLimits.java)

```java
UsageSnapshot getUsageSnapshot(long customerId, Long sourceAccountId, Instant asOf, LocalDate businessDate);
Guard lockStepUpGuard(long customerId);
Optional<Guard> tryLockStepUpGuard(long customerId);
StepUpDecision evaluateStepUpUnderGuard(Guard guard, long sourceAccountId, BigDecimal amount, String currency, StepUpPolicy policy);
Reservation reserveForPendingTransfer(Guard guard, TransferLink transfer, StepUpDecision decision);
Optional<Reservation> findPendingReservation(Guard guard, TransferLink transfer);
LimitCheck lockAndCheck(Guard guard, Reservation expected, Instant terminalAt, LocalDate businessDate);
ReservationState settleOrReleaseReservation(Guard guard, Reservation expected, Outcome outcome, Instant terminalAt, LocalDate businessDate, Allowed completion);
Evidence findSettlementEvidence(Guard guard, Reservation expected, RecoveryActor actor);
boolean required();
BigDecimal projectedAmount();
String policyVersion();
LocalDate businessDate();
```

Import tường minh: [JdbcLimitTransferStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/out/JdbcLimitTransferStore.java), [TransferLimitService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/TransferLimitService.java), [LimitTransferStore.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/application/port/LimitTransferStore.java), [TransferLimitAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/limit/TransferLimitAdapter.java), [TransferSettlementAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementAdapter.java), [TransferRecoveryAdapter.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferRecoveryAdapter.java), [TransferSettlementHandoff.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferSettlementHandoff.java), [TransferCreateAdapters.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/transfer/adapter/out/integration/TransferCreateAdapters.java), [TransferCreateIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferCreateIntegrationConfiguration.java), [TransferSettlementIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferSettlementIntegrationConfiguration.java).

## notification

### NotificationOutboxPort

[NotificationOutboxPort.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/api/NotificationOutboxPort.java)

```java
void enqueueTransferNotificationsInT2(List<TransferNotice> notices);
void enqueueTransferSmsInT2(List<TransferSms> notices);
```

Import tường minh: [NotificationOutboxService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/application/NotificationOutboxService.java), [TransferSettlementIntegrationConfiguration.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferSettlementIntegrationConfiguration.java).

### OtpGateway

[OtpGateway.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/api/OtpGateway.java)

```java
Result sendOtp(String challengeRef, long recipientUserId, String channel, char[] otp, Instant expiresAt, String correlationId);
```

Import tường minh: [OtpDispatchService.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/application/OtpDispatchService.java), [HttpSmsGateway.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/notification/adapter/out/HttpSmsGateway.java).

## recipient

Không có package `.api` provider công khai tại mốc này; xem adapter/application của module.

## transfer

Không có package `.api` provider công khai tại mốc này; xem adapter/application của module.

## Runtime controllers

| Source | Mapping annotations |
|---|---|
| [PasscodeController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/PasscodeController.java) | `@PostMapping("/api/v1/auth/passcode")` |
| [StepUpVerificationController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/StepUpVerificationController.java) | `@PostMapping("/api/v1/auth/step-up/verify")` |
| [TrustedDeviceController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/TrustedDeviceController.java) | `@GetMapping("/api/v1/auth/capabilities")`<br>`@GetMapping("/api/v1/auth/devices")`<br>`@PostMapping("/api/v1/auth/devices/registration/options")`<br>`@PostMapping("/api/v1/auth/devices/registration/verify")`<br>`@PostMapping("/api/v1/auth/devices/{ref}/revoke")` |
| [AuthController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/AuthController.java) | `@RequestMapping("/api/v1/auth")`<br>`@PostMapping("/login")`<br>`@PostMapping("/otp/verify")`<br>`@PostMapping("/challenges/{challengeId}/resend")`<br>`@PostMapping("/logout")`<br>`@GetMapping("/session")` |
| [StaffDirectoryController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/StaffDirectoryController.java) | `@GetMapping("/api/v1/admin/users")` |
| [FidoController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/identity/adapter/in/FidoController.java) | `@PostMapping({"/api/v1/auth/fido/verify", "/api/v1/auth/passcode/verify"})` |
| [DefaultLimitController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/in/DefaultLimitController.java) | `@PostMapping("/api/v1/admin/limits/default-backfill")` |
| [LimitCustomerController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/limit/adapter/in/LimitCustomerController.java) | `@RequestMapping("/api/v1/limits")`<br>`@GetMapping` |
| [RecipientResolveController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/recipient/adapter/in/RecipientResolveController.java) | `@RequestMapping("/api/v1/transfer-recipients")`<br>`@PostMapping(path = "/resolve", consumes = "application/json")` |
| [FraudFlagController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/FraudFlagController.java) | `@RequestMapping("/api/v1/fraud-flags")`<br>`@GetMapping`<br>`@PostMapping("/{id}/review")` |
| [AdvisoryAssessmentController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/fraud/adapter/in/AdvisoryAssessmentController.java) | `@RequestMapping("/api/v1/admin/advisory-assessments")`<br>`@GetMapping`<br>`@GetMapping("/{id}")` |
| [ApprovalAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/ApprovalAdminController.java) | `@RequestMapping("/api/v1/admin/approvals")`<br>`@GetMapping`<br>`@GetMapping("/{approvalId}")` |
| [AccountStatusAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/AccountStatusAdminController.java) | `@RequestMapping("/api/v1/admin")`<br>`@PostMapping("/accounts/{accountId}/status")`<br>`@PostMapping("/account-status/{id}/approve")` |
| [RetentionAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/RetentionAdminController.java) | `@RequestMapping("/api/v1/admin/retention/holds")`<br>`@PostMapping`<br>`@PostMapping("/{id}/approve")` |
| [RoleAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/RoleAdminController.java) | `@RequestMapping("/api/v1/admin/roles")`<br>`@PostMapping`<br>`@PostMapping("/{approvalId}/approve")` |
| [LimitAdminController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/admin/adapter/in/LimitAdminController.java) | `@RequestMapping("/api/v1/admin/limits")`<br>`@PostMapping`<br>`@PostMapping("/{approvalId}/approve")` |
| [HealthController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/common/config/HealthController.java) | `@GetMapping("/api/v1/health")` |
| [OpenApiContractController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/common/config/OpenApiContractController.java) | `@GetMapping(value = "/v3/api-docs", produces = "application/json")`<br>`@GetMapping(value = "/v3/api-docs.yaml", produces = "application/yaml")` |
| [RetentionController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/RetentionController.java) | `@RequestMapping("/api/v1/admin/retention")`<br>`@GetMapping("/holds")`<br>`@GetMapping("/policy")`<br>`@PostMapping("/archive")`<br>`@PostMapping("/archives/{id}/verify")` |
| [AuditController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/audit/adapter/in/AuditController.java) | `@RequestMapping("/api/v1/audit")`<br>`@GetMapping`<br>`@GetMapping("/{auditId}")`<br>`@GetMapping("/export")` |
| [AdminCustomerAccountsController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/in/AdminCustomerAccountsController.java) | `@RequestMapping("/api/v1/admin/customers")`<br>`@GetMapping("/{customerId}/accounts")` |
| [AccountController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/account/adapter/in/AccountController.java) | `@RequestMapping("/api/v1/accounts")`<br>`@GetMapping`<br>`@GetMapping("/{accountId}")` |
| [CustomerProfileController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerProfileController.java) | `@RequestMapping("/api/v1/customers")`<br>`@GetMapping("/me")` |
| [CustomerLifecycleController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerLifecycleController.java) | `@PostMapping("/api/v1/admin/customers/{id}/activate")` |
| [CustomerAdminDetailController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerAdminDetailController.java) | `@RequestMapping("/api/v1/admin/customers")`<br>`@GetMapping("/{customerId}")` |
| [CustomerNationalIdController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/banking/customer/adapter/in/CustomerNationalIdController.java) | `@RequestMapping("/api/v1/customers/me/national-id")`<br>`@GetMapping`<br>`@PostMapping` |
| [TransactionHistoryController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransactionHistoryController.java) | `@RequestMapping("/api/v1/transactions")`<br>`@GetMapping`<br>`@GetMapping("/{reference}")` |
| [TransferRiskAssessmentController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferRiskAssessmentController.java) | `@RequestMapping("/api/v1/transfer-risk-assessment")`<br>`@PostMapping` |
| [TransferController.java](../../digitalbanking-backend/src/main/java/com/simulatedbank/transfercandidate/web/TransferController.java) | `@RequestMapping("/api/v1/transfers")`<br>`@PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)`<br>`@GetMapping("/{reference}")` |
