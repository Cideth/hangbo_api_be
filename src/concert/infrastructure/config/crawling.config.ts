/**
 * Site-specific configuration for crawling
 */
export interface SiteConfig {
  enabled: boolean;
  urls: string[];
  maxDetailPagesPerSeed?: number;
  delayMillis?: number;
}

/**
 * Global crawling configuration
 */
export interface CrawlingConfig {
  maxDetailPagesPerSeed: number;
  delayMillis: number;
  userAgent: string;
  sites: Record<string, SiteConfig>;
}

/**
 * Default crawling configuration
 */
export const defaultCrawlingConfig: CrawlingConfig = {
  maxDetailPagesPerSeed: 30,
  delayMillis: 1000,
  userAgent: 'artist-calendar-bot/1.0',
  sites: {
    interpark: {
      enabled: false,
      urls: [],
      maxDetailPagesPerSeed: 50,
    },
    yes24: {
      enabled: false,
      urls: [],
    },
    melon: {
      enabled: false,
      urls: [],
    },
  },
};
