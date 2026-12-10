import { Module } from '@nestjs/common';
import { CareEpisodesModule } from '../care-episodes/care-episodes.module';
import { QuestionSlaService } from './question-sla.service';
import { TasksQuestionsController } from './tasks-questions.controller';
import { TasksQuestionsService } from './tasks-questions.service';

@Module({
  imports: [CareEpisodesModule],
  controllers: [TasksQuestionsController],
  providers: [TasksQuestionsService, QuestionSlaService],
  exports: [TasksQuestionsService, QuestionSlaService],
})
export class TasksQuestionsModule {}
