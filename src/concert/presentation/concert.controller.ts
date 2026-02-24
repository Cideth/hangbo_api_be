import { Controller, Get, Post, Query, Param } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConcertEvent } from '../domain/concert-event.entity';
import { ConcertIngestionService, IngestionResult } from '../application/concert-ingestion.service';

@Controller('concerts')
export class ConcertController {
  constructor(
    @InjectRepository(ConcertEvent)
    private readonly repository: Repository<ConcertEvent>,
    private readonly ingestionService: ConcertIngestionService,
  ) {}

  /**
   * Trigger concert crawling manually
   */
  @Post('crawl')
  async triggerCrawl(): Promise<IngestionResult> {
    return this.ingestionService.ingestFromCrawling();
  }

  /**
   * Get all concert events
   */
  @Get()
  async findAll(@Query('site') site?: string): Promise<ConcertEvent[]> {
    if (site) {
      return this.repository.find({
        where: { sourceSite: site },
        order: { crawledAt: 'DESC' },
      });
    }
    return this.repository.find({
      order: { crawledAt: 'DESC' },
    });
  }

  /**
   * Get concert event by ID
   */
  @Get(':id')
  async findOne(@Param('id') id: string): Promise<ConcertEvent | null> {
    return this.repository.findOne({ where: { id: parseInt(id, 10) } });
  }
}
