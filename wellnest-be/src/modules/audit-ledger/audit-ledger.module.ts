import { Global, Module } from '@nestjs/common';
import { AuditLedgerService } from './audit-ledger.service';

@Global()
@Module({
  providers: [AuditLedgerService],
  exports: [AuditLedgerService],
})
export class AuditLedgerModule {}
