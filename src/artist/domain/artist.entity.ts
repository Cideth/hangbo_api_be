export class Artist {
  constructor(
    public readonly id: string,
    public readonly spotifyId: string,
    public readonly name: string,
    public readonly genres: string[],
    public readonly popularity: number,
    public readonly imageUrl?: string,
    public readonly images?: string[],
    public readonly followers?: number,
    public readonly externalUrls?: Record<string, string>,
    public readonly aliases?: string[],
    public readonly embeddingText?: string,
  ) {}

  static fromSpotifyData(spotifyArtist: any): Artist {
    return new Artist(
      spotifyArtist.id,
      spotifyArtist.id,
      spotifyArtist.name,
      spotifyArtist.genres || [],
      spotifyArtist.popularity || 0,
      spotifyArtist.images?.[0]?.url,
      Array.isArray(spotifyArtist.images)
        ? spotifyArtist.images.map((img: any) => img.url).filter(Boolean)
        : undefined,
      spotifyArtist.followers?.total,
      spotifyArtist.external_urls,
      undefined, // aliases not provided by Spotify
      undefined, // embedding text not provided by Spotify
    );
  }

  toJSON() {
    return {
      id: this.id,
      spotifyId: this.spotifyId,
      name: this.name,
      genres: this.genres,
      popularity: this.popularity,
      imageUrl: this.imageUrl,
      images: this.images,
      followers: this.followers,
      externalUrls: this.externalUrls,
      aliases: this.aliases,
      embeddingText: this.embeddingText,
    };
  }
}
