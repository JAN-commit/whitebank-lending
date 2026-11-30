import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CollectionsClock } from './collections-clock';
import { CollectionsController } from './collections.controller';
import { COLLECTION_ENTITIES } from './collections.entity';
import { CollectionsService } from './collections.service';
import { WorkoutService } from './workout.service';

/** Collections and recovery (PRD F7, spec collections). Talks to core only through DELINQUENCY_FEED and CORE_SERVICING. */
@Module({
  imports: [TypeOrmModule.forFeature(COLLECTION_ENTITIES)],
  controllers: [CollectionsController],
  providers: [CollectionsClock, CollectionsService, WorkoutService],
  exports: [CollectionsClock],
})
export class CollectionsModule {}
