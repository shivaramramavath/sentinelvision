import { Module } from '@nestjs/common';
import { AjvEventValidator } from '../../libs/common/events/event-validator.js';
import { CandidatesModule } from './candidates.module.js';
import { CANDIDATE_EVENT_VALIDATOR } from './candidates.tokens.js';
import {
  CandidateEventHandler,
  CandidateKafkaConsumer,
} from './infrastructure/messaging/consumers/candidate.consumer.js';

@Module({
  imports: [CandidatesModule],
  providers: [
    {
      provide: CANDIDATE_EVENT_VALIDATOR,
      useFactory: () => new AjvEventValidator(),
    },
    CandidateEventHandler,
    CandidateKafkaConsumer,
  ],
  exports: [CandidateEventHandler, CandidateKafkaConsumer],
})
export class CandidatesQueueModule {}
