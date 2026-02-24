import { ConcertEvent } from './concert-event.entity';

export interface IConcertEventRepository {
  /**
   * Find a concert event by its source detail URL
   */
  findBySourceDetailUrl(sourceDetailUrl: string): Promise<ConcertEvent | null>;

  /**
   * Save a concert event (create or update)
   */
  save(concertEvent: ConcertEvent): Promise<ConcertEvent>;

  /**
   * Find all concert events
   */
  findAll(): Promise<ConcertEvent[]>;

  /**
   * Find concert events by source site
   */
  findBySourceSite(sourceSite: string): Promise<ConcertEvent[]>;

  /**
   * Delete a concert event
   */
  delete(id: number): Promise<void>;
}

export const CONCERT_EVENT_REPOSITORY = Symbol('CONCERT_EVENT_REPOSITORY');
