import { ConcertEvent } from './concert-event.entity';

/**
 * Parsed concert event from crawling
 * Temporary DTO before converting to entity
 */
export class ParsedConcertEvent {
  title: string;
  category?: string;
  posterUrl?: string;
  place?: string;
  period?: string;
  time?: string;
  age?: string;
  price?: string;
  sourceSite: string;
  sourceSeedUrl?: string;
  sourceDetailUrl: string;

  constructor(data: Partial<ParsedConcertEvent>) {
    Object.assign(this, data);
  }

  /**
   * Convert parsed event to ConcertEvent entity
   */
  toEntity(): ConcertEvent {
    const event = new ConcertEvent();
    event.title = this.title;
    event.category = this.category || null;
    event.posterUrl = this.posterUrl || null;
    event.place = this.place || null;
    event.period = this.period || null;
    event.runningTime = this.time || null;
    event.ageLimit = this.age || null;
    event.price = this.price || null;
    event.sourceSite = this.sourceSite;
    event.sourceSeedUrl = this.sourceSeedUrl || null;
    event.sourceDetailUrl = this.sourceDetailUrl;
    return event;
  }

  /**
   * Validate parsed event
   */
  isValid(): boolean {
    return !!(this.title?.trim()) && !!(this.sourceDetailUrl?.trim());
  }
}
