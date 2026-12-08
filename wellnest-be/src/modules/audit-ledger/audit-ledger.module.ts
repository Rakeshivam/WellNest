import { Global, Module } from '@nestjs/common';
import { AuditLedgerController } from './audit-ledger.controller';
import { AuditLedgerService } from './audit-ledger.service';

@Global()
@Module({
  controllers: [AuditLedgerController],
  providers: [AuditLedgerService],
  exports: [AuditLedgerService],
})
export class AuditLedgerModule {}
