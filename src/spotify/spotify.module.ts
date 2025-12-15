import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SpotifyController } from './spotify.controller';
import { SpotifyService } from './spotify.service';
import { SpotifyAuthService } from './spotify-auth.service';

@Module({
  imports: [HttpModule],
  controllers: [SpotifyController],
  providers: [SpotifyAuthService, SpotifyService],
})
export class SpotifyModule {}
