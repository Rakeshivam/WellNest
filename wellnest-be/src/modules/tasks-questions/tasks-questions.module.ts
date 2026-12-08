import { Module } from '@nestjs/common';
import { TasksQuestionsController } from './tasks-questions.controller';
import { TasksQuestionsService } from './tasks-questions.service';

@Module({
  controllers: [TasksQuestionsController],
  providers: [TasksQuestionsService],
  exports: [TasksQuestionsService],
})
export class TasksQuestionsModule {}
