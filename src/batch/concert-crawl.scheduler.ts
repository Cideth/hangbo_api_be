import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConcertIngestionService } from '../concert/application/concert-ingestion.service';

/**
 * Concert crawling scheduler
 *
 * Equivalent to Spring's ApiCallBatchScheduler
 * Runs periodic crawling jobs
 */
@Injectable()
export class ConcertCrawlScheduler {
  private readonly logger = new Logger(ConcertCrawlScheduler.name);

  constructor(private readonly ingestionService: ConcertIngestionService) {}

  /**
   * Run concert crawling every day at 3 AM
   *
   * Cron expression: 0 0 3 * * *
   * - Second: 0
   * - Minute: 0
   * - Hour: 3
   * - Day of month: *
   * - Month: *
   * - Day of week: *
   */
  @Cron('0 0 3 * * *', {
    name: 'concert-crawl-daily',
    timeZone: 'Asia/Seoul',
  })
  async handleDailyCrawl(): Promise<void> {
    this.logger.log('╔══════════════════════════════════════════════════════════════');
    this.logger.log('║ ⏰ 일일 크롤링 시작 (스케줄러)');
    this.logger.log('╚══════════════════════════════════════════════════════════════');

    try {
      const result = await this.ingestionService.ingestFromCrawling();

      this.logger.log('╔══════════════════════════════════════════════════════════════');
      this.logger.log('║ ✅ 일일 크롤링 완료');
      this.logger.log(
        `║ 📊 크롤링: ${result.crawled} | 신규: ${result.inserted} | 업데이트: ${result.updated} | 스킵: ${result.skipped}`,
      );
      this.logger.log('╚══════════════════════════════════════════════════════════════');
    } catch (error) {
      this.logger.error('❌ 일일 크롤링 실패', error);
    }
  }

  /**
   * Run concert crawling every 3 hours (optional)
   *
   * Cron expression: 0 0 (star-slash)3 (star) (star) (star)
   * Uncomment to enable hourly crawling
   */
  // @Cron('0 0 */3 * * *', {
  //   name: 'concert-crawl-hourly',
  //   timeZone: 'Asia/Seoul',
  // })
  // async handleHourlyCrawl(): Promise<void> {
  //   this.logger.log('⏰ 3시간 주기 크롤링 시작');
  //   try {
  //     const result = await this.ingestionService.ingestFromCrawling();
  //     this.logger.log(`✅ 3시간 주기 크롤링 완료: ${JSON.stringify(result)}`);
  //   } catch (error) {
  //     this.logger.error('❌ 3시간 주기 크롤링 실패', error);
  //   }
  // }
}
