# Artist Calendar - 아티스트 내한 공연 알림 시스템

좋아하는 아티스트의 한국 공연 일정을 자동으로 수집하고 알림을 받는 시스템입니다.

---

## 🎯 주요 기능

### ✅ 구현 완료

1. **아티스트 검색 및 매핑**
   - Spotify API 기반 아티스트 검색
   - Vector DB(Vectra)를 활용한 의미 기반 검색
   - "IU", "아이유", "이지은" → 동일 아티스트 자동 매핑

2. **콘서트 정보 크롤링**
   - 인터파크 티켓 크롤링 (Puppeteer)
   - 공연 제목, 장소, 기간, 가격 등 자동 수집
   - DB 중복 체크 및 자동 업데이트

3. **스케줄러**
   - 매일 새벽 3시 자동 크롤링
   - 수동 트리거 API 제공

### 🚧 진행 중

4. **알림 시스템**
   - [ ] 이메일 알림
   - [ ] Slack 알림
   - [ ] 신규 공연 발견 시 자동 알림

5. **추가 크롤러**
   - [x] 인터파크
   - [ ] 예스24
   - [ ] 멜론티켓

6. **API 통합**
   - [ ] Bandsintown API (해외 아티스트)

---

## 🏗️ 아키텍처

### DDD (Domain-Driven Design) 기반

```
src/
├── artist/                     # 아티스트 도메인
│   ├── domain/
│   ├── application/
│   ├── infrastructure/
│   └── presentation/
├── concert/                    # 콘서트 도메인 ✨ NEW
│   ├── domain/
│   │   ├── concert-event.entity.ts
│   │   ├── concert-event.repository.interface.ts
│   │   └── parsed-concert-event.ts
│   ├── application/
│   │   └── concert-ingestion.service.ts
│   ├── infrastructure/
│   │   ├── concert-event.repository.ts
│   │   ├── config/
│   │   │   └── crawling.config.ts
│   │   └── crawling/
│   │       ├── interpark.crawler.ts
│   │       ├── interpark.parser.ts
│   │       ├── site-crawler.interface.ts
│   │       └── site-parser.interface.ts
│   └── presentation/
│       └── concert.controller.ts
├── batch/                      # 배치 작업 ✨ NEW
│   ├── concert-crawl.scheduler.ts
│   └── batch.module.ts
└── spotify/                    # Spotify 통합
```

---

## 🚀 시작하기

### 1. 요구사항

- Node.js 18.x 이상
- PostgreSQL 14.x 이상
- npm 또는 yarn

### 2. 설치

```bash
# 의존성 설치
npm install

# 환경 변수 설정
cp .env.example .env
# .env 파일 편집 (DB 정보, Spotify API 키 등)
```

### 3. 환경 변수 설정

`.env` 파일:

```env
# Spotify API
SPOTIFY_CLIENT_ID=your_client_id
SPOTIFY_CLIENT_SECRET=your_client_secret

# Database (PostgreSQL)
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_DATABASE=artist_calendar

# Crawling (JSON 형식)
CRAWLING_CONFIG={"maxDetailPagesPerSeed":30,"sites":{"interpark":{"enabled":true,"urls":["http://ticket.interpark.com/TPGoodsList.asp?Ca=Liv&SubCa=1"]}}}
```

### 4. 데이터베이스 준비

```bash
# PostgreSQL 설치 (Mac)
brew install postgresql@14
brew services start postgresql@14

# 데이터베이스 생성
createdb artist_calendar
```

### 5. 실행

```bash
# 개발 모드
npm run start:dev

# 프로덕션 빌드
npm run build
npm run start:prod
```

---

## 📡 API 사용법

### 아티스트 검색

```bash
# 아티스트 검색
GET /artists/search?q=IU

# 응답 예시
[
  {
    "spotifyId": "3HqSLMAZ3g3d5poNaI7GOU",
    "name": "IU",
    "popularity": 82,
    "followers": 9482087,
    "genres": ["k-pop", "korean r&b"],
    "imageUrl": "https://...",
    "aliases": ["IU", "아이유", "이지은"]
  }
]
```

### 콘서트 조회

```bash
# 모든 콘서트 조회
GET /concerts

# 사이트별 필터링
GET /concerts?site=interpark

# 특정 콘서트 조회
GET /concerts/1
```

### 수동 크롤링 트리거

```bash
POST /concerts/crawl

# 응답 예시
{
  "crawled": 20,
  "inserted": 15,
  "updated": 3,
  "skipped": 2
}
```

---

## ⏰ 스케줄러

### 자동 크롤링

- **일일 크롤링**: 매일 새벽 3시 (Asia/Seoul)
- **Cron 표현식**: `0 0 3 * * *`

로그 확인:

```bash
# 실시간 로그
npm run start:dev

# 출력 예시
[ConcertCrawlScheduler] ⏰ 일일 크롤링 시작 (스케줄러)
[Interpark] 🚀 크롤링 시작 (즉시 저장 모드)
[Interpark] 📋 총 50 개 중 20 개 크롤링 예정
[Interpark] 💾 [1/20] 신규 저장: 아이유 콘서트
...
[ConcertCrawlScheduler] ✅ 일일 크롤링 완료
```

---

## 🛠️ 기술 스택

| 항목 | 기술 |
|------|------|
| **프레임워크** | NestJS 10.x |
| **언어** | TypeScript |
| **ORM** | TypeORM |
| **데이터베이스** | PostgreSQL |
| **Vector DB** | Vectra (로컬 파일 기반) |
| **크롤링** | Puppeteer (Headless Chrome) |
| **HTML 파싱** | Cheerio |
| **스케줄러** | @nestjs/schedule |
| **API 클라이언트** | Axios |
| **임베딩** | HuggingFace Transformers.js |

---

## 📊 데이터베이스 스키마

### ConcertEvent (concert_events)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| `id` | SERIAL | Primary Key |
| `title` | VARCHAR(500) | 공연 제목 |
| `category` | VARCHAR(200) | 카테고리 (콘서트, 뮤지컬 등) |
| `posterUrl` | VARCHAR(1000) | 포스터 이미지 URL |
| `place` | VARCHAR(300) | 공연 장소 |
| `period` | VARCHAR(200) | 공연 기간 |
| `runningTime` | VARCHAR(100) | 공연 시간 |
| `ageLimit` | VARCHAR(100) | 관람 연령 |
| `price` | VARCHAR(2000) | 가격 정보 |
| `sourceSite` | VARCHAR(50) | 출처 사이트 (interpark, yes24 등) |
| `sourceSeedUrl` | VARCHAR(500) | 시드 URL |
| `sourceDetailUrl` | VARCHAR(500) | 상세 URL (Unique) |
| `crawledAt` | TIMESTAMP | 크롤링 시간 |
| `updatedAt` | TIMESTAMP | 업데이트 시간 |

---

## 🔧 개발 가이드

### 새로운 크롤러 추가

1. **파서 구현** (`src/concert/infrastructure/crawling/`)

```typescript
@Injectable()
export class Yes24Parser implements ISiteParser {
  canParse(url: string): boolean {
    return url?.includes('ticket.yes24.com') || false;
  }

  getPriority(): number {
    return 10;
  }

  parse(pageUrl: string, html: string): ParsedConcertEvent | null {
    // 파싱 로직 구현
  }
}
```

2. **크롤러 구현**

```typescript
@Injectable()
export class Yes24Crawler implements ISiteCrawler {
  getSiteName(): string {
    return 'yes24';
  }

  async crawlAll(config: SiteConfig): Promise<ParsedConcertEvent[]> {
    // 크롤링 로직 구현
  }
}
```

3. **모듈에 등록** (`concert.module.ts`)

```typescript
providers: [
  Yes24Parser,
  Yes24Crawler,
  {
    provide: 'SITE_CRAWLERS',
    useFactory: (interpark, yes24) => [interpark, yes24],
    inject: [InterparkCrawler, Yes24Crawler],
  },
]
```

---

## 📚 참고 문서

- [마이그레이션 가이드](./MIGRATION.md) - Spring → NestJS 변환 과정
- [CLAUDE.md](./CLAUDE.md) - 프로젝트 아키텍처 및 컨텍스트
- [NestJS Documentation](https://docs.nestjs.com)
- [TypeORM Documentation](https://typeorm.io)

---

## 🤝 기여

이슈와 PR은 언제나 환영합니다!

---

## 📝 라이선스

MIT License
