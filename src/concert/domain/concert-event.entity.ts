import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity('concert_events')
@Index('idx_source_url', ['sourceDetailUrl'], { unique: true })
export class ConcertEvent {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'varchar', length: 500, nullable: false })
  title: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  category: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  posterUrl: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  place: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  period: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  runningTime: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  ageLimit: string | null;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  price: string | null;

  @Column({ type: 'varchar', length: 50, nullable: false })
  sourceSite: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  sourceSeedUrl: string | null;

  @Column({ type: 'varchar', length: 500, nullable: false, unique: true })
  sourceDetailUrl: string;

  @CreateDateColumn({ type: 'timestamp', name: 'crawled_at' })
  crawledAt: Date;

  @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' })
  updatedAt: Date;

  /**
   * Update entity with data from another ConcertEvent
   */
  updateFrom(other: Partial<ConcertEvent>): void {
    if (other.title !== undefined) this.title = other.title;
    if (other.category !== undefined) this.category = other.category;
    if (other.posterUrl !== undefined) this.posterUrl = other.posterUrl;
    if (other.place !== undefined) this.place = other.place;
    if (other.period !== undefined) this.period = other.period;
    if (other.runningTime !== undefined) this.runningTime = other.runningTime;
    if (other.ageLimit !== undefined) this.ageLimit = other.ageLimit;
    if (other.price !== undefined) this.price = other.price;
  }
}
