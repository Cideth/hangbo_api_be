import {
  Controller,
  Get,
  Query,
  Param,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ArtistSearchService } from '../application/artist-search.service';
import { ArtistSearchResponseDto } from './dto/artist-search.dto';

@Controller('artists')
export class ArtistController {
  constructor(private readonly artistSearchService: ArtistSearchService) {}

  @Get('search')
  async searchArtists(
    @Query('q') query: string,
  ): Promise<ArtistSearchResponseDto[]> {
    if (!query) {
      throw new HttpException(
        { message: 'query parameter "q" is required' },
        HttpStatus.BAD_REQUEST,
      );
    }

    const artists = await this.artistSearchService.searchArtist(query);
    return artists.map((artist) => artist.toJSON());
  }

  @Get(':id')
  async getArtistById(@Param('id') id: string): Promise<ArtistSearchResponseDto> {
    const artist = await this.artistSearchService.getArtistById(id);

    if (!artist) {
      throw new HttpException(
        { message: 'Artist not found' },
        HttpStatus.NOT_FOUND,
      );
    }

    return artist.toJSON();
  }
}
