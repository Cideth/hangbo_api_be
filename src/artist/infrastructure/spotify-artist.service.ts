import { Injectable, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { SpotifyAuthService } from '../../spotify/spotify-auth.service';
import { Artist } from '../domain/artist.entity';

@Injectable()
export class SpotifyArtistService {
  private readonly logger = new Logger(SpotifyArtistService.name);

  constructor(
    private readonly spotifyAuthService: SpotifyAuthService,
    private readonly httpService: HttpService,
  ) {}

  async searchArtistByName(name: string): Promise<Artist[]> {
    try {
      const token = await this.spotifyAuthService.getAccessToken();

      const response = await firstValueFrom(
        this.httpService.get('https://api.spotify.com/v1/search', {
          params: {
            q: name,
            type: 'artist',
            limit: 10,
          },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      );

      const artists = response.data.artists?.items || [];
      return artists.map((artist: any) => Artist.fromSpotifyData(artist));
    } catch (error) {
      this.logger.error('Spotify 아티스트 검색 실패:', error.message);
      throw new HttpException(
        {
          message: 'Spotify API 요청 실패',
          error: error.message,
        },
        error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getArtistById(spotifyId: string): Promise<Artist | null> {
    try {
      const token = await this.spotifyAuthService.getAccessToken();

      const response = await firstValueFrom(
        this.httpService.get(`https://api.spotify.com/v1/artists/${spotifyId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      );

      return Artist.fromSpotifyData(response.data);
    } catch (error) {
      this.logger.error('Spotify 아티스트 정보 조회 실패:', error.message);
      return null;
    }
  }
}
