import { Injectable, Logger } from '@nestjs/common';
import * as cheerio from 'cheerio';
import { ParsedConcertEvent } from '../../domain/parsed-concert-event';
import { ISiteParser } from './site-parser.interface';

/**
 * Interpark ticket parser
 *
 * URL pattern: http://ticket.interpark.com/goods/XXXXX
 *
 * Parsing strategy:
 * - Extract title from meta tags or CSS selectors
 * - Extract venue, date, price from infoItem elements
 * - Extract poster image from posterBoxImage
 */
@Injectable()
export class InterparkParser implements ISiteParser {
  private readonly logger = new Logger(InterparkParser.name);
  private readonly DATE_PATTERN = /(\d{4})\.(\d{2})\.(\d{2})/;
  private readonly TIME_PATTERN = /(\d{2}):(\d{2})/;

  canParse(url: string): boolean {
    return url?.includes('ticket.interpark.com') || false;
  }

  getPriority(): number {
    return 10; // High priority
  }

  parse(pageUrl: string, html: string): ParsedConcertEvent | null {
    this.logger.debug(`[InterparkParser] 🎯 Parsing: ${pageUrl}`);

    try {
      const $ = cheerio.load(html);

      // 1. Extract title
      const title = this.extractTitle($);
      if (!title) {
        this.logger.warn(`[InterparkParser] ❌ No title found: ${pageUrl}`);
        return null;
      }

      // 2. Extract other fields
      const category = this.extractCategory($);
      const posterUrl = this.extractPoster($);
      const place = this.extractInfo($, '장소');
      const period = this.extractInfo($, '공연기간');
      const runningTime = this.extractInfo($, '공연시간');
      const ageLimit = this.extractInfo($, '관람연령');
      const price = this.extractInfo($, '가격');

      const event = new ParsedConcertEvent({
        title,
        category,
        posterUrl,
        place,
        period,
        time: runningTime,
        age: ageLimit,
        price,
        sourceSite: 'interpark',
        sourceDetailUrl: pageUrl,
      });

      this.logger.debug(`[InterparkParser] ✅ Parsed: ${title}`);
      return event;
    } catch (error) {
      this.logger.error(`[InterparkParser] ❌ Parse error: ${error.message}`);
      return null;
    }
  }

  private extractTitle($: cheerio.CheerioAPI): string | null {
    // Try meta tag
    const metaTitle = $('meta[property="og:title"]').attr('content');
    if (metaTitle) {
      this.logger.debug(`[InterparkParser] Found og:title: ${metaTitle}`);
      return metaTitle.trim();
    }

    // Try h1.prdTitle
    const h1Title = $('h1.prdTitle').text().trim();
    if (h1Title) {
      this.logger.debug(`[InterparkParser] Found h1.prdTitle: ${h1Title}`);
      return h1Title;
    }

    // Try title tag
    const titleTag = $('title').text().trim();
    if (titleTag && titleTag.includes(' - ')) {
      const extracted = titleTag.split(' - ')[0].trim();
      this.logger.debug(`[InterparkParser] Found title tag: ${extracted}`);
      return extracted;
    }

    return null;
  }

  private extractCategory($: cheerio.CheerioAPI): string | null {
    const tags: string[] = [];
    $('.tagText span').each((_, el) => {
      const text = $(el).text().trim();
      if (text) tags.push(text);
    });
    return tags.length > 0 ? tags.join(' ') : null;
  }

  private extractPoster($: cheerio.CheerioAPI): string | null {
    // Try .posterBoxImage img
    let src = $('.posterBoxImage img').attr('src');
    if (src) {
      if (src.startsWith('//')) src = 'https:' + src;
      return src;
    }

    // Try og:image
    const ogImage = $('meta[property="og:image"]').attr('content');
    if (ogImage) return ogImage;

    return null;
  }

  private extractInfo($: cheerio.CheerioAPI, key: string): string | null {
    let result: string | null = null;

    $('.infoItem').each((_, item) => {
      const label = $(item).find('.infoLabel').text();
      if (label.includes(key)) {
        result = $(item).find('.infoDesc').text().trim();
        return false; // Break the loop
      }
    });

    return result;
  }
}
