import { Artist } from './artist.entity';

export interface IArtistRepository {
  findByName(name: string): Promise<Artist[]>;
  findById(id: string): Promise<Artist | null>;
  save(artist: Artist, query?: string): Promise<void>;
  saveMany(
    artists: Artist[],
    query?: string,
    targetSpotifyId?: string,
  ): Promise<void>;
}
