import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

@Injectable()
export class SpotifyAuthService implements OnModuleInit {
  private readonly logger = new Logger(SpotifyAuthService.name);
  private accessToken: string;
  private tokenExpiresAt: number;
  private readonly clientId: string;
  private readonly clientSecret: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.clientId = this.configService.get<string>('SPOTIFY_CLIENT_ID');
    this.clientSecret = this.configService.get<string>('SPOTIFY_CLIENT_SECRET');

    if (!this.clientId || !this.clientSecret) {
      throw new Error(
        'SPOTIFY_CLIENT_ID와 SPOTIFY_CLIENT_SECRET 값이 설정되지 않았습니다. .env를 확인하세요.',
      );
    }
  }

  async onModuleInit() {
    await this.refreshToken();
  }

  private async refreshToken(): Promise<void> {
    try {
      const credentials = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

      const response = await firstValueFrom(
        this.httpService.post<SpotifyTokenResponse>(
          'https://accounts.spotify.com/api/token',
          'grant_type=client_credentials',
          {
            headers: {
              'Authorization': `Basic ${credentials}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
          },
        ),
      );

      this.accessToken = response.data.access_token;
      this.tokenExpiresAt = Date.now() + response.data.expires_in * 1000;

      this.logger.log('Spotify access token이 성공적으로 갱신되었습니다.');

      // 만료 5분 전에 자동 갱신
      const refreshTime = response.data.expires_in * 1000 - 5 * 60 * 1000;
      setTimeout(() => this.refreshToken(), refreshTime);
    } catch (error) {
      this.logger.error('Spotify access token 갱신 실패:', error.message);
      throw error;
    }
  }

  async getAccessToken(): Promise<string> {
    // 토큰이 만료되었거나 곧 만료될 경우 갱신
    if (!this.accessToken || Date.now() >= this.tokenExpiresAt - 60000) {
      await this.refreshToken();
    }

    return this.accessToken;
  }
}
