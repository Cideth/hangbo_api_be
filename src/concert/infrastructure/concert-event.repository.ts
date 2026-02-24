import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConcertEvent } from '../domain/concert-event.entity';
import { IConcertEventRepository } from '../domain/concert-event.repository.interface';

@Injectable()
export class ConcertEventRepository implements IConcertEventRepository {
  constructor(
    @InjectRepository(ConcertEvent)
    private readonly repository: Repository<ConcertEvent>,
  ) {}

  async findBySourceDetailUrl(sourceDetailUrl: string): Promise<ConcertEvent | null> {
    return this.repository.findOne({
      where: { sourceDetailUrl },
    });
  }

  async save(concertEvent: ConcertEvent): Promise<ConcertEvent> {
    return this.repository.save(concertEvent);
  }

  async findAll(): Promise<ConcertEvent[]> {
    return this.repository.find({
      order: { crawledAt: 'DESC' },
    });
  }

  async findBySourceSite(sourceSite: string): Promise<ConcertEvent[]> {
    return this.repository.find({
      where: { sourceSite },
      order: { crawledAt: 'DESC' },
    });
  }

  async delete(id: number): Promise<void> {
    await this.repository.delete(id);
  }
}
