import { Controller, Get, Query, HttpException, HttpStatus } from '@nestjs/common';
import { SpotifyService } from './spotify.service';

@Controller('search')
export class SpotifyController {
  constructor(private readonly spotifyService: SpotifyService) {}

  @Get()
  async search(@Query('q') query: string) {
    if (!query) {
      throw new HttpException(
        { message: 'query parameter "q" is required' },
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.spotifyService.searchArtist(query);
  }
}
