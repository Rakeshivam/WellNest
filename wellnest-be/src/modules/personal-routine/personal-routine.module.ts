import { Module } from '@nestjs/common';
import { PersonalRoutineController } from './personal-routine.controller';
import { PersonalRoutineService } from './personal-routine.service';

@Module({
  controllers: [PersonalRoutineController],
  providers: [PersonalRoutineService],
  exports: [PersonalRoutineService],
})
export class PersonalRoutineModule {}
