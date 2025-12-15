import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ArtistController } from './presentation/artist.controller';
import { ArtistSearchService } from './application/artist-search.service';
import { ArtistRepository } from './infrastructure/artist.repository';
import { VectraService } from './infrastructure/vectra.service';
import { SpotifyArtistService } from './infrastructure/spotify-artist.service';
import { SpotifyAuthService } from '../spotify/spotify-auth.service';

@Module({
  imports: [HttpModule],
  controllers: [ArtistController],
  providers: [
    ArtistSearchService,
    {
      provide: 'IArtistRepository',
      useClass: ArtistRepository,
    },
    ArtistRepository,
    VectraService,
    SpotifyArtistService,
    SpotifyAuthService,
  ],
  exports: [ArtistSearchService],
})
export class ArtistModule {}
