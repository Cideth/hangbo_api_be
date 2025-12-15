import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalIndex } from 'vectra';
import * as path from 'path';
import * as fs from 'fs';
import { pipeline, FeatureExtractionPipeline } from '@xenova/transformers';

@Injectable()
export class VectraService implements OnModuleInit {
  private readonly logger = new Logger(VectraService.name);
  private index: LocalIndex;
  private readonly indexPath: string;
  private embedder: FeatureExtractionPipeline | null = null;

  constructor(private readonly configService: ConfigService) {
    this.indexPath = path.join(process.cwd(), 'data', 'vectra-index');
  }

  async onModuleInit() {
    try {
      // Ensure directory exists
      if (!fs.existsSync(this.indexPath)) {
        fs.mkdirSync(this.indexPath, { recursive: true });
      }

      this.index = new LocalIndex(this.indexPath);

      // Check if index is created
      if (!(await this.index.isIndexCreated())) {
        await this.index.createIndex();
        this.logger.log('Vectra index created');
      }

      // HuggingFace multilingual sentence transformer 로드
      this.logger.log('Loading multilingual sentence transformer...');
      this.embedder = await pipeline(
        'feature-extraction',
        'Xenova/all-MiniLM-L6-v2', // 경량, 빠름, 다국어 지원
      );
      this.logger.log('✅ Semantic embedding model loaded (한글-영문 의미 유사도 지원)');

      this.logger.log(`Vectra DB initialized (${this.indexPath})`);
    } catch (error) {
      this.logger.error('Vectra DB initialization failed:', error.message);
      this.logger.warn('Falling back to simple hash-based embeddings');
    }
  }

  async addArtists(
    artists: Array<{ id: string; name: string; metadata: any }>,
  ) {
    if (!this.index) {
      this.logger.warn('Vectra index not initialized');
      return;
    }

    try {
      // 인덱스가 삭제된 경우 재생성
      if (!(await this.index.isIndexCreated())) {
        await this.index.createIndex();
        this.logger.log('Vectra index recreated (missing on disk)');
      }

      // 입력 배치 내에서 spotifyId 중복 제거
      const uniqueBySpotifyId = new Map<string, (typeof artists)[number]>();
      for (const artist of artists) {
        const canonicalId = String(
          artist.metadata?.canonicalId || artist.id || '',
        ).trim();
        if (!canonicalId) continue;
        uniqueBySpotifyId.set(canonicalId, artist);
      }

      // 인덱스에 이미 존재하는 spotifyId와 merge(aliases 포함) 후 재작성
      const existingItems = await this.index.listItems();
      const existingBySpotifyId = new Map<
        string,
        { id: string; metadata: any }
      >();
      for (const item of existingItems) {
        const sid = String(
          item.metadata?.canonicalId || item.metadata?.spotifyId || '',
        ).trim();
        if (!sid) continue;
        existingBySpotifyId.set(sid, {
          id: item.id,
          metadata: item.metadata,
        });
      }

      for (const artist of uniqueBySpotifyId.values()) {
        const canonicalId = String(
          artist.metadata?.canonicalId || artist.id || '',
        ).trim();
        const existing = canonicalId
          ? existingBySpotifyId.get(canonicalId)
          : undefined;

        const aliases = new Set<string>();
        const incomingAliases = Array.isArray(artist.metadata?.aliases)
          ? artist.metadata.aliases
          : [];
        for (const a of incomingAliases) aliases.add(String(a));
        if (existing?.metadata?.aliases) {
          for (const a of existing.metadata.aliases) aliases.add(String(a));
        }

        if (existing) {
          await this.index.deleteItem(existing.id);
        }

        // 실제 의미 기반 임베딩 생성 (OpenAI API 사용)
        const embeddingText = artist.metadata?.embeddingText || artist.name;
        const vector = await this.generateEmbedding(embeddingText);

        await this.index.insertItem({
          vector,
          metadata: {
            ...artist.metadata,
            spotifyId: artist.id,
            canonicalId,
            name: artist.name,
            aliases: Array.from(aliases),
          },
        });
      }

      this.logger.log(`${artists.length} artists saved to Vectra`);
    } catch (error) {
      this.logger.error('Failed to save artists:', error.message);
      throw error;
    }
  }

  async searchArtistsByName(name: string, limit: number = 10) {
    if (!this.index) {
      this.logger.warn('Vectra index not initialized');
      return { ids: [], metadatas: [], documents: [] };
    }

    try {
      if (!(await this.index.isIndexCreated())) {
        this.logger.warn(
          'Vectra index missing on disk; returning empty search result',
        );
        return { ids: [], metadatas: [], documents: [] };
      }

      // HuggingFace multilingual sentence transformer로 의미 기반 검색
      const queryVector = await this.generateEmbedding(name);
      const results = await this.index.queryItems(queryVector, name, limit);

      // 의미 기반 임베딩 결과를 문자열 필터로 정제
      const filtered = results.filter((r) => {
        const candidate = String(r.item.metadata.name || '').toLowerCase();
        const aliases: string[] = Array.isArray(r.item.metadata.aliases)
          ? r.item.metadata.aliases
          : [];
        const queryLower = name.toLowerCase();
        const querySlug = this.normalizeString(name);

        // alias 매칭: query와 alias가 서로 포함 관계인지 확인 (양방향)
        const aliasHit = aliases.some((a) => {
          const lower = String(a).toLowerCase();
          const slug = this.normalizeString(String(a));
          return (
            lower.includes(queryLower) ||
            queryLower.includes(lower) ||
            (!!querySlug &&
              !!slug &&
              (slug.includes(querySlug) || querySlug.includes(slug)))
          );
        });

        return (
          candidate.includes(queryLower) ||
          queryLower.includes(candidate) ||
          aliasHit
        );
      });

      // alias exact-match fallback (정규화 기준)
      if (filtered.length === 0) {
        const exact = results.filter((r) => {
          const aliases: string[] = Array.isArray(r.item.metadata.aliases)
            ? r.item.metadata.aliases
            : [];
          const queryLower = name.toLowerCase();
          const querySlug = this.normalizeString(name);
          return aliases.some((a) => {
            const lower = String(a).toLowerCase();
            const slug = this.normalizeString(String(a));
            return lower === queryLower || (!!querySlug && slug === querySlug);
          });
        });
        if (exact.length > 0) {
          this.logger.log('Alias exact match fallback used');
          return {
            ids: exact.map((r) => String(r.item.metadata.spotifyId || '')),
            metadatas: exact.map((r) => r.item.metadata),
            documents: exact.map((r) => String(r.item.metadata.name || '')),
          };
        }
      }

      return {
        ids: filtered.map((r) => String(r.item.metadata.spotifyId || '')),
        metadatas: filtered.map((r) => r.item.metadata),
        documents: filtered.map((r) => String(r.item.metadata.name || '')),
      };
    } catch (error) {
      this.logger.error('Failed to search artists:', error.message);
      return { ids: [], metadatas: [], documents: [] };
    }
  }

  async getArtistById(id: string) {
    if (!this.index) {
      this.logger.warn('Vectra index not initialized');
      return null;
    }

    try {
      if (!(await this.index.isIndexCreated())) {
        this.logger.warn('Vectra index missing on disk; get by id aborted');
        return null;
      }

      // Vectra doesn't have direct ID lookup, so we need to list all items and filter
      const allItems = await this.index.listItems();
      const item = allItems.find((i) => String(i.metadata.spotifyId) === id);

      if (!item) {
        return null;
      }

      return {
        id: String(item.metadata.spotifyId),
        metadata: item.metadata,
        document: String(item.metadata.name || ''),
      };
    } catch (error) {
      this.logger.error('Failed to get artist:', error.message);
      return null;
    }
  }

  // HuggingFace multilingual sentence transformer로 의미 기반 임베딩
  private async generateEmbedding(text: string): Promise<number[]> {
    if (this.embedder) {
      try {
        // HuggingFace Transformers.js: 한글-영문 의미 유사도!
        // "IU"와 "아이유"가 유사한 벡터를 가짐
        const output = await this.embedder(text, {
          pooling: 'mean',
          normalize: true,
        });

        // Tensor를 배열로 변환
        const embedding = Array.from(output.data) as number[];

        // 1536 차원으로 맞추기 (패딩 또는 축소)
        if (embedding.length < 1536) {
          // 패딩
          return [...embedding, ...new Array(1536 - embedding.length).fill(0)];
        } else if (embedding.length > 1536) {
          // 축소
          return embedding.slice(0, 1536);
        }
        return embedding;
      } catch (error) {
        this.logger.error(
          `HuggingFace 임베딩 실패: ${error.message}, fallback to simple hash`,
        );
        return this.generateSimpleEmbedding(text);
      }
    }

    // Fallback: 간단한 해시 기반
    return this.generateSimpleEmbedding(text);
  }

  // 간단한 해시 기반 임베딩 (fallback)
  private generateSimpleEmbedding(text: string): number[] {
    const vector = new Array(1536).fill(0);
    const hash = this.simpleHash(text);

    for (let i = 0; i < 1536; i++) {
      vector[i] = Math.sin((hash + i) * 0.1);
    }

    return vector;
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  }

  private normalizeString(value?: string): string {
    if (!value) return '';
    return value.toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
  }
}
