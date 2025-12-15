import { Injectable, Logger, Inject } from '@nestjs/common';
import { Artist } from '../domain/artist.entity';
import { IArtistRepository } from '../domain/artist.repository.interface';
import { SpotifyArtistService } from '../infrastructure/spotify-artist.service';

@Injectable()
export class ArtistSearchService {
  private readonly logger = new Logger(ArtistSearchService.name);

  constructor(
    @Inject('IArtistRepository')
    private readonly artistRepository: IArtistRepository,
    private readonly spotifyArtistService: SpotifyArtistService,
  ) {}

  async searchArtist(query: string): Promise<Artist[]> {
    this.logger.log(`아티스트 검색 시작: ${query}`);

    const cachedArtists = await this.artistRepository.findByName(query);

    if (cachedArtists.length > 0) {
      this.logger.log(`캐시에서 ${cachedArtists.length}명의 아티스트 발견`);
      // Spotify API와 동일하게 popularity와 followers 기준으로 정렬
      const sorted = cachedArtists.sort((a, b) => {
        // 1순위: popularity (높은 순)
        if (b.popularity !== a.popularity) {
          return b.popularity - a.popularity;
        }
        // 2순위: followers (높은 순)
        return (b.followers || 0) - (a.followers || 0);
      });
      return sorted;
    }

    this.logger.log('캐시 미스 - Spotify API 호출');
    const spotifyArtists = await this.spotifyArtistService.searchArtistByName(query);

    if (spotifyArtists.length > 0) {
      this.logger.log(`Spotify에서 ${spotifyArtists.length}명의 아티스트 발견 - 캐시 저장`);
      // 첫 번째 아티스트(가장 관련성 높음)에만 query를 alias로 추가
      await this.artistRepository.saveMany(
        spotifyArtists,
        query,
        spotifyArtists[0].spotifyId, // 첫 번째 아티스트 ID
      );
    }

    return spotifyArtists;
  }

  async getArtistById(spotifyId: string): Promise<Artist | null> {
    this.logger.log(`아티스트 ID 조회: ${spotifyId}`);

    const cachedArtist = await this.artistRepository.findById(spotifyId);

    if (cachedArtist) {
      this.logger.log('캐시에서 아티스트 발견');
      return cachedArtist;
    }

    this.logger.log('캐시 미스 - Spotify API 호출');
    const spotifyArtist = await this.spotifyArtistService.getArtistById(spotifyId);

    if (spotifyArtist) {
      this.logger.log('Spotify에서 아티스트 발견 - 캐시 저장');
      await this.artistRepository.save(spotifyArtist);
    }

    return spotifyArtist;
  }
}
