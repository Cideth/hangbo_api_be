import { Injectable } from '@nestjs/common';
import { Artist } from '../domain/artist.entity';
import { IArtistRepository } from '../domain/artist.repository.interface';
import { VectraService } from './vectra.service';

@Injectable()
export class ArtistRepository implements IArtistRepository {
  constructor(private readonly vectraService: VectraService) {}

  async findByName(name: string): Promise<Artist[]> {
    const results = await this.vectraService.searchArtistsByName(name, 10);

    if (!results.metadatas || results.metadatas.length === 0) {
      return [];
    }

    return results.metadatas.map((metadata: any, index: number) => {
      return new Artist(
        results.ids[index],
        metadata.spotifyId,
        metadata.name,
        metadata.genres || [],
        metadata.popularity || 0,
        metadata.imageUrl,
        Array.isArray(metadata.images) ? metadata.images : undefined,
        metadata.followers,
        metadata.externalUrls ? JSON.parse(metadata.externalUrls) : undefined,
        Array.isArray(metadata.aliases) ? metadata.aliases : undefined,
        metadata.embeddingText,
      );
    });
  }

  async findById(id: string): Promise<Artist | null> {
    const result = await this.vectraService.getArtistById(id);

    if (!result) {
      return null;
    }

    const metadata = result.metadata as any;

    return new Artist(
      result.id,
      metadata.spotifyId,
      metadata.name,
      metadata.genres || [],
      metadata.popularity || 0,
      metadata.imageUrl,
      Array.isArray(metadata.images) ? metadata.images : undefined,
      metadata.followers,
      metadata.externalUrls ? JSON.parse(metadata.externalUrls) : undefined,
      Array.isArray(metadata.aliases) ? metadata.aliases : undefined,
      metadata.embeddingText,
    );
  }

  async save(artist: Artist, query?: string): Promise<void> {
    await this.saveMany([artist], query, artist.spotifyId);
  }

  async saveMany(
    artists: Artist[],
    query?: string,
    targetSpotifyId?: string,
  ): Promise<void> {
    const normalize = (value?: string) =>
      value
        ? value
            .toLowerCase()
            .replace(/[^a-z0-9가-힣]/g, '')
        : undefined;
    const queryLower = query?.toLowerCase();
    const querySlug = normalize(query);
    const unique = (arr: (string | undefined)[]) =>
      Array.from(new Set(arr.filter(Boolean).map((v) => String(v!))));
    const splitCollab = (value?: string) => {
      if (!value) return [];
      const parts = value
        .replace(/feat\.?/gi, ' ')
        .replace(/[\&xX]/g, ' ')
        .split(/[\s/,+]+/)
        .map((p) => p.trim())
        .filter(Boolean);
      return parts;
    };

    const vectraArtists = artists.map((artist) => {
      const aliases = new Set<string>();
      const nameLower = artist.name?.toLowerCase();
      const nameSlug = normalize(artist.name);

      if (artist.name) aliases.add(artist.name);
      if (nameLower) aliases.add(nameLower);
      if (nameSlug) aliases.add(nameSlug);

      // 기존 alias도 확인 (이미 저장된 아티스트의 경우)
      const existingAliases = Array.isArray(artist.aliases) ? artist.aliases : [];
      const existingAliasesLower = existingAliases.map((a) =>
        String(a).toLowerCase(),
      );
      const existingAliasesSlugs = existingAliases
        .map((a) => normalize(String(a)))
        .filter(Boolean) as string[];

      // 쿼리가 실제 이름 또는 기존 alias와 유사할 때만 alias에 포함
      const queryLooksRelated =
        (!!queryLower && nameLower?.includes(queryLower)) ||
        (!!querySlug && !!nameSlug && nameSlug.includes(querySlug)) ||
        (!!queryLower &&
          existingAliasesLower.some((a) => a.includes(queryLower))) ||
        (!!querySlug &&
          existingAliasesSlugs.some((a) => a.includes(querySlug)));

      // 동적 학습: Spotify가 반환한 첫 번째 아티스트(가장 관련성 높음)에 query 추가
      // "아이유" 검색 → Spotify가 IU 반환 → IU의 alias에 "아이유" 추가
      const isTopResult = targetSpotifyId && artist.spotifyId === targetSpotifyId;

      // 중요: queryLooksRelated이거나 첫 번째 결과일 때만 쿼리를 alias에 추가
      // 이렇게 하면 AKMU를 검색했을 때 "아이유"가 alias로 추가되지 않음
      if (queryLooksRelated || isTopResult) {
        if (query) aliases.add(query);
        if (queryLower) aliases.add(queryLower);
        if (querySlug) aliases.add(querySlug);
      }

      // 콜라보/구분자 기반 분해
      splitCollab(artist.name).forEach((p) => {
        aliases.add(p);
        const n = normalize(p);
        if (n) aliases.add(n);
      });

      const aliasesArr = Array.from(aliases);

      // embedding_text 구성: 아티스트명과 주요 별명만 포함 (의미 기반 검색 최적화)
      // 장르나 키워드를 너무 많이 넣으면 핵심 alias 검색이 약해짐
      const embeddingTextTokens = unique([
        artist.name,
        ...aliasesArr.slice(0, 10), // 주요 alias만 포함
      ]);
      const embeddingText = embeddingTextTokens.join(' ');

      return {
        id: artist.id,
        name: artist.name,
        metadata: {
          spotifyId: artist.spotifyId,
          canonicalId: artist.spotifyId, // strict: Spotify ID를 canonical로 사용
          name: artist.name,
          genres: artist.genres,
          popularity: artist.popularity,
          imageUrl: artist.imageUrl,
          images: artist.images,
          followers: artist.followers,
          externalUrls: artist.externalUrls
            ? JSON.stringify(artist.externalUrls)
            : undefined,
          aliases: aliasesArr,
          embeddingText,
        },
      };
    });

    await this.vectraService.addArtists(vectraArtists);
  }
}
