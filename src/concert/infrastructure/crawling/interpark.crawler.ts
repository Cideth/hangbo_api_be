import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as puppeteer from 'puppeteer';
import { ParsedConcertEvent } from '../../domain/parsed-concert-event';
import { ConcertEvent } from '../../domain/concert-event.entity';
import { SiteConfig } from '../config/crawling.config';
import { ISiteCrawler } from './site-crawler.interface';
import { InterparkParser } from './interpark.parser';

enum SaveResult {
  INSERTED = 'INSERTED',
  UPDATED = 'UPDATED',
  SKIPPED = 'SKIPPED',
}

/**
 * Interpark crawler using Puppeteer
 *
 * Equivalent to Spring's InterparkCrawler (Selenium → Puppeteer)
 */
@Injectable()
export class InterparkCrawler implements ISiteCrawler {
  private readonly logger = new Logger(InterparkCrawler.name);
  private readonly SKIP_ALERT_PATTERNS = ['판매종료', '품절', '구매불가', '더 이상 구매할 수 없습니다'];
  private readonly MAX_URLS = 20;

  constructor(
    @InjectRepository(ConcertEvent)
    private readonly repository: Repository<ConcertEvent>,
    private readonly parser: InterparkParser,
  ) {}

  /**
   * Helper function to replace deprecated page.waitForTimeout()
   */
  private async wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  getSiteName(): string {
    return 'interpark';
  }

  getPriority(): number {
    return 10;
  }

  async crawlAll(config: SiteConfig): Promise<ParsedConcertEvent[]> {
    const results: ParsedConcertEvent[] = [];

    if (!config?.urls || config.urls.length === 0) {
      this.logger.warn('[Interpark] ⚠️ No URLs configured');
      return results;
    }

    this.logger.log('╔══════════════════════════════════════════════════════════════');
    this.logger.log('║ [Interpark] 🚀 크롤링 시작 (즉시 저장 모드)');
    this.logger.log('╚══════════════════════════════════════════════════════════════');

    let browser: puppeteer.Browser | null = null;
    let totalSaved = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;

    try {
      this.logger.log('[Interpark] 🌐 Puppeteer 브라우저 생성 중...');
      browser = await this.createOptimizedBrowser();
      this.logger.log('[Interpark] ✅ Puppeteer 브라우저 생성 완료');

      // 1. Collect all URLs
      const allUrls: string[] = [];
      for (const seedUrl of config.urls) {
        const urls = await this.extractDetailUrls(browser, seedUrl);
        for (const url of urls) {
          if (!allUrls.includes(url)) {
            allUrls.push(url);
          }
        }
      }

      const urlCount = Math.min(allUrls.length, this.MAX_URLS);
      this.logger.log(`[Interpark] 📋 총 ${allUrls.length} 개 중 ${urlCount} 개 크롤링 예정`);

      // 2. Crawl + Immediate save
      for (let i = 0; i < urlCount; i++) {
        const url = allUrls[i];
        this.logger.log(`[Interpark] 🔄 [${i + 1}/${urlCount}] ${url}`);

        try {
          const event = await this.crawlDetailPage(browser, url);

          if (event?.isValid()) {
            // ✅ Immediate DB save
            const saveResult = await this.saveImmediately(event);

            results.push(event);

            switch (saveResult) {
              case SaveResult.INSERTED:
                totalSaved++;
                this.logger.log(`[Interpark] 💾 [${i + 1}/${urlCount}] 신규 저장: ${event.title}`);
                break;
              case SaveResult.UPDATED:
                totalUpdated++;
                this.logger.log(`[Interpark] 🔄 [${i + 1}/${urlCount}] 업데이트: ${event.title}`);
                break;
              case SaveResult.SKIPPED:
                totalSkipped++;
                this.logger.warn(`[Interpark] ⏭️ [${i + 1}/${urlCount}] 스킵: ${event.title}`);
                break;
            }
          } else {
            totalSkipped++;
            this.logger.warn(`[Interpark] ❌ [${i + 1}/${urlCount}] 파싱 실패`);
          }
        } catch (error) {
          totalSkipped++;
          this.logger.warn(`[Interpark] ❌ [${i + 1}/${urlCount}] 오류: ${error.message}`);
        }

        // Progress log (every 5 items)
        if ((i + 1) % 5 === 0) {
          this.logger.log(
            `[Interpark] 📊 진행률: ${i + 1}/${urlCount} (저장: ${totalSaved}, 업데이트: ${totalUpdated}, 스킵: ${totalSkipped})`,
          );
        }
      }
    } catch (error) {
      this.logger.error(`[Interpark] ❌ 크롤링 실패: ${error.message}`);
    } finally {
      if (browser) {
        await browser.close();
        this.logger.log('[Interpark] 🧹 Puppeteer 브라우저 종료');
      }
    }

    this.logger.log('╔══════════════════════════════════════════════════════════════');
    this.logger.log('║ [Interpark] 🏁 크롤링 완료');
    this.logger.log(`║ 📊 저장: ${totalSaved} | 업데이트: ${totalUpdated} | 스킵: ${totalSkipped}`);
    this.logger.log('╚══════════════════════════════════════════════════════════════');

    return results;
  }

  /**
   * ✅ Immediate DB save (individual transaction)
   */
  private async saveImmediately(event: ParsedConcertEvent): Promise<SaveResult> {
    try {
      this.logger.debug(`[Interpark] 💾 저장 시도: ${event.title}`);

      // Check duplicate
      const existing = await this.repository.findOne({
        where: { sourceDetailUrl: event.sourceDetailUrl },
      });

      if (existing) {
        // Update
        existing.updateFrom(event.toEntity());
        const saved = await this.repository.save(existing);
        this.logger.log(`[Interpark] 🔄 DB 업데이트 완료: id=${saved.id}`);
        return SaveResult.UPDATED;
      } else {
        // Insert
        const newEntity = event.toEntity();
        const saved = await this.repository.save(newEntity);
        this.logger.log(`[Interpark] 💾 DB 저장 완료: id=${saved.id}, title=${saved.title}`);
        return SaveResult.INSERTED;
      }
    } catch (error) {
      this.logger.error(`[Interpark] ❌ DB 저장 실패: ${event.title} - ${error.message}`);
      return SaveResult.SKIPPED;
    }
  }

  /**
   * Extract detail URLs from list page
   */
  private async extractDetailUrls(browser: puppeteer.Browser, listUrl: string): Promise<string[]> {
    const urls: string[] = [];
    let page: puppeteer.Page | null = null;

    try {
      this.logger.log(`[Interpark] 📡 목록 페이지: ${listUrl}`);

      page = await browser.newPage();
      await page.goto(listUrl, { waitUntil: 'networkidle0', timeout: 60000 });

      // Dismiss alerts
      await this.dismissAlerts(page);

      await this.wait(5000);

      // Extract links
      const links = await page.$$eval('a[href*="GoodsInfo"]', (elements) =>
        elements.map((el) => (el as HTMLAnchorElement).href).filter((href) => href && href.trim()),
      );

      urls.push(...new Set(links)); // Remove duplicates

      this.logger.log(`[Interpark] ✅ URL 수집: ${urls.length}`);
    } catch (error) {
      this.logger.error(`[Interpark] ❌ URL 추출 실패: ${error.message}`);
    } finally {
      if (page) await page.close();
    }

    return urls;
  }

  /**
   * Crawl detail page
   */
  private async crawlDetailPage(browser: puppeteer.Browser, url: string): Promise<ParsedConcertEvent | null> {
    let page: puppeteer.Page | null = null;

    try {
      page = await browser.newPage();
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });

      // Check for skip alerts
      const shouldSkip = await this.shouldSkip(page);
      if (shouldSkip) {
        return null;
      }

      await this.wait(5000);

      // Get HTML content
      const html = await page.content();

      if (!html || html.length < 1000) {
        return null;
      }

      // Parse using InterparkParser
      return this.parser.parse(url, html);
    } catch (error) {
      this.logger.warn(`[Interpark] ❌ 크롤링 오류: ${error.message}`);
      return null;
    } finally {
      if (page) await page.close();
    }
  }

  /**
   * Check if page should be skipped (based on alert messages)
   */
  private async shouldSkip(page: puppeteer.Page): Promise<boolean> {
    try {
      await this.wait(500);

      // Check for alert dialog
      page.on('dialog', async (dialog) => {
        const message = dialog.message();
        const shouldSkip = this.SKIP_ALERT_PATTERNS.some((pattern) => message.includes(pattern));
        await dialog.accept();
        return shouldSkip;
      });

      return false;
    } catch (error) {
      return false;
    }
  }

  /**
   * Dismiss any alert dialogs
   */
  private async dismissAlerts(page: puppeteer.Page): Promise<void> {
    for (let i = 0; i < 3; i++) {
      try {
        await this.wait(300);
        page.on('dialog', async (dialog) => {
          await dialog.accept();
        });
      } catch (error) {
        break;
      }
    }
  }

  /**
   * Create optimized Puppeteer browser
   * (Equivalent to Spring's createOptimizedDriver)
   */
  private async createOptimizedBrowser(): Promise<puppeteer.Browser> {
    return puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        '--window-size=1920,1080',
        '--disable-extensions',
        '--disable-images',
      ],
      defaultViewport: {
        width: 1920,
        height: 1080,
      },
    });
  }
}
