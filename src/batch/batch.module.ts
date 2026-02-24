import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ConcertModule } from '../concert/concert.module';
import { ConcertCrawlScheduler } from './concert-crawl.scheduler';

@Module({
  imports: [
    ScheduleModule.forRoot(), // Enable scheduling
    ConcertModule, // Import concert module for ingestion service
  ],
  providers: [ConcertCrawlScheduler],
})
export class BatchModule {}
