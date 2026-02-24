import { ParsedConcertEvent } from '../../domain/parsed-concert-event';
import { SiteConfig } from '../config/crawling.config';

/**
 * Interface for site-specific crawlers
 *
 * Each crawler is responsible for:
 * - Navigating list pages
 * - Extracting detail URLs
 * - Parsing detail pages
 * - Returning parsed events
 */
export interface ISiteCrawler {
  /**
   * Get the site name this crawler handles
   */
  getSiteName(): string;

  /**
   * Get the crawler priority (lower is higher priority)
   */
  getPriority(): number;

  /**
   * Crawl all pages from the configured URLs
   *
   * @param config Site-specific configuration
   * @returns List of parsed concert events
   */
  crawlAll(config: SiteConfig): Promise<ParsedConcertEvent[]>;
}
