import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { SpotifyAuthService } from './spotify-auth.service';

@Injectable()
export class SpotifyService {
  constructor(
    private readonly spotifyAuthService: SpotifyAuthService,
    private readonly httpService: HttpService,
  ) {}

  async searchArtist(query: string) {
    try {
      const token = await this.spotifyAuthService.getAccessToken();

      const response = await firstValueFrom(
        this.httpService.get('https://api.spotify.com/v1/search', {
          params: {
            q: query,
            type: 'artist',
          },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      );

      return response.data;
    } catch (error) {
      throw new HttpException(
        {
          message: 'Spotify API 요청 실패',
          error: error.message,
        },
        error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
