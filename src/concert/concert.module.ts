import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConcertEvent } from './domain/concert-event.entity';
import { ConcertEventRepository } from './infrastructure/concert-event.repository';
import { CONCERT_EVENT_REPOSITORY } from './domain/concert-event.repository.interface';
import { ConcertController } from './presentation/concert.controller';
import { ConcertIngestionService } from './application/concert-ingestion.service';
import { InterparkParser } from './infrastructure/crawling/interpark.parser';
import { InterparkCrawler } from './infrastructure/crawling/interpark.crawler';
import { ISiteCrawler } from './infrastructure/crawling/site-crawler.interface';
import { defaultCrawlingConfig, CrawlingConfig } from './infrastructure/config/crawling.config';
import { CRAWLING_CONFIG } from './infrastructure/config/crawling-config.token';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [TypeOrmModule.forFeature([ConcertEvent])],
  controllers: [ConcertController],
  providers: [
    // Repository
    {
      provide: CONCERT_EVENT_REPOSITORY,
      useClass: ConcertEventRepository,
    },
    ConcertEventRepository,

    // Parsers
    InterparkParser,

    // Crawlers
    InterparkCrawler,

    // Provide all crawlers as array
    {
      provide: 'SITE_CRAWLERS',
      useFactory: (interparkCrawler: InterparkCrawler): ISiteCrawler[] => {
        return [interparkCrawler];
      },
      inject: [InterparkCrawler],
    },

    // Crawling configuration
    {
      provide: CRAWLING_CONFIG,
      useFactory: (configService: ConfigService): CrawlingConfig => {
        // Load from environment variables (JSON string from .env)
        const crawlingConfigJson = configService.get<string>('CRAWLING_CONFIG');
        let crawlingConfig: Partial<CrawlingConfig> = {};

        if (crawlingConfigJson) {
          try {
            crawlingConfig = JSON.parse(crawlingConfigJson);
          } catch (error) {
            console.warn('Failed to parse CRAWLING_CONFIG, using defaults');
          }
        }

        // Merge with defaults
        return {
          ...defaultCrawlingConfig,
          ...crawlingConfig,
          sites: {
            ...defaultCrawlingConfig.sites,
            ...crawlingConfig?.sites,
          },
        };
      },
      inject: [ConfigService],
    },

    // Ingestion service
    ConcertIngestionService,
  ],
  exports: [ConcertIngestionService],
})
export class ConcertModule {}
