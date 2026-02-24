import { Injectable, Logger, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ParsedConcertEvent } from '../domain/parsed-concert-event';
import { ConcertEvent } from '../domain/concert-event.entity';
import { ISiteCrawler } from '../infrastructure/crawling/site-crawler.interface';
import { CrawlingConfig } from '../infrastructure/config/crawling.config';
import { CRAWLING_CONFIG } from '../infrastructure/config/crawling-config.token';

export interface IngestionResult {
  crawled: number;
  inserted: number;
  updated: number;
  skipped: number;
}

enum SaveResult {
  INSERTED = 'INSERTED',
  UPDATED = 'UPDATED',
  SKIPPED = 'SKIPPED',
}

/**
 * Concert Ingestion Service
 *
 * Orchestrates the crawling and saving of concert events
 * Equivalent to Spring's ConcertIngestionService
 */
@Injectable()
export class ConcertIngestionService {
  private readonly logger = new Logger(ConcertIngestionService.name);

  constructor(
    @InjectRepository(ConcertEvent)
    private readonly repository: Repository<ConcertEvent>,
    @Inject('SITE_CRAWLERS')
    private readonly crawlers: ISiteCrawler[],
    @Inject(CRAWLING_CONFIG)
    private readonly crawlingConfig: CrawlingConfig,
  ) {}

  async ingestFromCrawling(): Promise<IngestionResult> {
    return this.ingestAll();
  }

  async ingestAll(): Promise<IngestionResult> {
    this.logger.log('╔══════════════════════════════════════════════════════════════');
    this.logger.log('║ 🚀 콘서트 수집 시작');
    this.logger.log('╚══════════════════════════════════════════════════════════════');

    // Create crawler map
    const crawlerMap = new Map<string, ISiteCrawler>();
    for (const crawler of this.crawlers) {
      crawlerMap.set(crawler.getSiteName(), crawler);
    }
    this.logger.log(`[Ingestion] 📋 등록된 크롤러: ${Array.from(crawlerMap.keys()).join(', ')}`);

    // Log global config
    this.logger.log('[Ingestion] 📋 전역 설정:');
    this.logger.log(`[Ingestion]    - maxDetailPagesPerSeed: ${this.crawlingConfig.maxDetailPagesPerSeed}`);
    this.logger.log(`[Ingestion]    - delayMillis: ${this.crawlingConfig.delayMillis}`);
    this.logger.log(`[Ingestion]    - userAgent: ${this.crawlingConfig.userAgent}`);

    // Get site configurations
    const sites = this.crawlingConfig.sites;
    this.logger.log(`[Ingestion] 📋 설정된 사이트: ${Object.keys(sites).join(', ')}`);

    if (!sites || Object.keys(sites).length === 0) {
      this.logger.error('[Ingestion] ❌ 설정된 사이트가 없습니다! 환경 변수 확인 필요');
      return { crawled: 0, inserted: 0, updated: 0, skipped: 0 };
    }

    let totalCrawled = 0;
    let totalInserted = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;

    for (const [siteName, siteConfig] of Object.entries(sites)) {
      this.logger.log(`[Ingestion] 🔍 사이트 '${siteName}' 설정:`);
      this.logger.log(`[Ingestion]    - enabled: ${siteConfig.enabled}`);
      this.logger.log(`[Ingestion]    - urls: ${siteConfig.urls?.join(', ') || 'none'}`);
      this.logger.log(`[Ingestion]    - maxDetailPagesPerSeed: ${siteConfig.maxDetailPagesPerSeed || 'default'}`);

      if (!siteConfig.enabled) {
        this.logger.log(`[Ingestion] ⏭️ 비활성 사이트 스킵: ${siteName}`);
        continue;
      }

      if (!siteConfig.urls || siteConfig.urls.length === 0) {
        this.logger.warn(`[Ingestion] ⚠️ URL이 없음: ${siteName}`);
        continue;
      }

      const crawler = crawlerMap.get(siteName);
      if (!crawler) {
        this.logger.warn(`[Ingestion] ⚠️ 크롤러 없음: ${siteName} (등록된 크롤러: ${Array.from(crawlerMap.keys()).join(', ')})`);
        continue;
      }

      this.logger.log('┌──────────────────────────────────────────────────────────────');
      this.logger.log(`│ 🌐 ${siteName} 사이트 처리 시작`);
      this.logger.log('└──────────────────────────────────────────────────────────────');

      try {
        const events = await crawler.crawlAll(siteConfig);
        totalCrawled += events.length;
        this.logger.log(`[Ingestion] 📥 ${siteName} 크롤링 완료: ${events.length} 건`);

        for (const event of events) {
          const result = await this.saveOrUpdate(event);
          switch (result) {
            case SaveResult.INSERTED:
              totalInserted++;
              break;
            case SaveResult.UPDATED:
              totalUpdated++;
              break;
            case SaveResult.SKIPPED:
              totalSkipped++;
              break;
          }
        }

        this.logger.log(`[Ingestion] ✅ ${siteName} 저장 완료`);
      } catch (error) {
        this.logger.error(`[Ingestion] ❌ ${siteName} 처리 실패: ${error.message}`);
      }
    }

    const result: IngestionResult = {
      crawled: totalCrawled,
      inserted: totalInserted,
      updated: totalUpdated,
      skipped: totalSkipped,
    };

    this.logger.log('╔══════════════════════════════════════════════════════════════');
    this.logger.log('║ 🏁 콘서트 수집 완료');
    this.logger.log(
      `║ 📊 크롤링: ${totalCrawled} | 신규: ${totalInserted} | 업데이트: ${totalUpdated} | 스킵: ${totalSkipped}`,
    );
    this.logger.log('╚══════════════════════════════════════════════════════════════');

    return result;
  }

  private async saveOrUpdate(event: ParsedConcertEvent): Promise<SaveResult> {
    if (!event || !event.isValid()) {
      this.logger.debug('[Ingestion] ⏭️ 유효하지 않은 데이터 스킵');
      return SaveResult.SKIPPED;
    }

    try {
      const existing = await this.repository.findOne({
        where: { sourceDetailUrl: event.sourceDetailUrl },
      });

      if (existing) {
        existing.updateFrom(event.toEntity());
        await this.repository.save(existing);
        this.logger.debug(`[Ingestion] 🔄 업데이트: ${event.title}`);
        return SaveResult.UPDATED;
      } else {
        const newEntity = event.toEntity();
        await this.repository.save(newEntity);
        this.logger.log(`[Ingestion] ➕ 신규 저장: ${event.title}`);
        return SaveResult.INSERTED;
      }
    } catch (error) {
      this.logger.warn(`[Ingestion] ⚠️ 저장 실패: ${event.title} - ${error.message}`);
      return SaveResult.SKIPPED;
    }
  }
}
