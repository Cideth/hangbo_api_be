import { ParsedConcertEvent } from '../../domain/parsed-concert-event';

/**
 * Interface for site-specific parsers
 *
 * Parsers extract structured data from HTML
 */
export interface ISiteParser {
  /**
   * Check if this parser can handle the given URL
   */
  canParse(url: string): boolean;

  /**
   * Get parser priority (lower is higher priority)
   */
  getPriority(): number;

  /**
   * Parse HTML and extract concert event data
   *
   * @param pageUrl The source URL
   * @param html The HTML content
   * @returns Parsed event or null if parsing failed
   */
  parse(pageUrl: string, html: string): ParsedConcertEvent | null;
}
