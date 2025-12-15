export class ArtistSearchResponseDto {
  id: string;
  spotifyId: string;
  name: string;
  genres: string[];
  popularity: number;
  imageUrl?: string;
  images?: string[];
  followers?: number;
  externalUrls?: Record<string, string>;
  aliases?: string[];
  embeddingText?: string;
}

export class ArtistSearchQueryDto {
  q: string;
}
