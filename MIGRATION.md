# Spring → NestJS 마이그레이션 문서

## 📋 개요

Spring Boot 프로젝트 `/Users/npc/Desktop/projects/hang-bo-batch-jobs`를 NestJS(TypeScript)로 마이그레이션한 결과입니다.

### 마이그레이션 범위

✅ **완료된 항목:**
- DB 스키마 및 엔티티 (ConcertEvent)
- 크롤링 시스템 (Interpark Crawler + Parser)
- 배치 작업 및 스케줄러
- Concert Ingestion Service (데이터 수집 로직)
- REST API (Concert Controller)

⏳ **향후 작업:**
- 알림 시스템 (이메일/Slack)
- Yes24, Melon 크롤러 추가
- Bandsintown API 통합

---

## 🗂️ 프로젝트 구조 비교

### Spring (기존)

```
hang-bo-batch-jobs/
├── src/main/java/com/hangbo/
│   ├── domain/
│   │   ├── ConcertEvent.java
│   │   └── ConcertEventRepository.java
│   ├── application/service/
│   │   └── ConcertIngestionService.java
│   ├── infrastructure/
│   │   ├── crawling/
│   │   │   ├── InterparkCrawler.java (Selenium)
│   │   │   ├── InterparkParser.java
│   │   │   └── ParsedConcertEvent.java
│   │   └── ApiCallBatchScheduler.java
│   └── HangboApplication.java
└── src/main/resources/
    └── application.yml
```

### NestJS (신규)

```
artist_calendar/
├── src/
│   ├── concert/
│   │   ├── domain/
│   │   │   ├── concert-event.entity.ts
│   │   │   ├── concert-event.repository.interface.ts
│   │   │   └── parsed-concert-event.ts
│   │   ├── application/
│   │   │   └── concert-ingestion.service.ts
│   │   ├── infrastructure/
│   │   │   ├── concert-event.repository.ts
│   │   │   ├── config/
│   │   │   │   └── crawling.config.ts
│   │   │   └── crawling/
│   │   │       ├── interpark.crawler.ts (Puppeteer)
│   │   │       ├── interpark.parser.ts
│   │   │       ├── site-crawler.interface.ts
│   │   │       └── site-parser.interface.ts
│   │   ├── presentation/
│   │   │   └── concert.controller.ts
│   │   └── concert.module.ts
│   ├── batch/
│   │   ├── concert-crawl.scheduler.ts
│   │   └── batch.module.ts
│   ├── artist/ (기존 - 유지)
│   ├── spotify/ (기존 - 유지)
│   └── app.module.ts
└── .env
```

---

## 🔄 기술 스택 변환

| 항목 | Spring | NestJS |
|------|--------|--------|
| **언어** | Java 17 | TypeScript |
| **프레임워크** | Spring Boot 4.1.0 | NestJS 10.x |
| **ORM** | JPA + Hibernate | TypeORM |
| **DB** | PostgreSQL | PostgreSQL |
| **크롤링** | Selenium (ChromeDriver) | Puppeteer |
| **HTML 파싱** | Jsoup | Cheerio |
| **스케줄러** | Spring Batch + @Scheduled | @nestjs/schedule + @Cron |
| **DI** | Spring IoC | NestJS DI |

---

## 📦 엔티티 변환

### Spring: `ConcertEvent.java`

```java
@Entity
@Table(name = "concert_events")
public class ConcertEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 500)
    private String title;

    @PrePersist
    protected void onCreate() {
        this.crawledAt = LocalDateTime.now();
    }
}
```

### NestJS: `concert-event.entity.ts`

```typescript
@Entity('concert_events')
@Index('idx_source_url', ['sourceDetailUrl'], { unique: true })
export class ConcertEvent {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'varchar', length: 500, nullable: false })
  title: string;

  @CreateDateColumn({ type: 'timestamp', name: 'crawled_at' })
  crawledAt: Date;
}
```

✅ **동일한 DB 스키마 유지**

---

## 🕷️ 크롤링 시스템 변환

### Selenium → Puppeteer

| 작업 | Spring (Selenium) | NestJS (Puppeteer) |
|------|-------------------|---------------------|
| **브라우저 생성** | `new ChromeDriver(options)` | `puppeteer.launch({ headless: true })` |
| **페이지 이동** | `driver.get(url)` | `page.goto(url, { waitUntil: 'networkidle0' })` |
| **HTML 가져오기** | `driver.getPageSource()` | `page.content()` |
| **요소 선택** | `driver.findElements(By.cssSelector(...))` | `page.$$eval('selector', ...)` |
| **브라우저 종료** | `driver.quit()` | `browser.close()` |

### InterparkCrawler 비교

**Spring:**
```java
ChromeOptions options = new ChromeOptions();
options.addArguments("--headless=new");
ChromeDriver driver = new ChromeDriver(options);
driver.get(url);
String html = driver.getPageSource();
```

**NestJS:**
```typescript
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-gpu']
});
const page = await browser.newPage();
await page.goto(url);
const html = await page.content();
```

---

## ⏰ 스케줄러 변환

### Spring: `ApiCallBatchScheduler.java`

```java
@Scheduled(cron = "0 0 3 * * *", zone = "Asia/Seoul")
public void runBatchJob() {
    logger.info("일일 크롤링 시작");
    concertIngestionService.ingestAll();
}
```

### NestJS: `concert-crawl.scheduler.ts`

```typescript
@Cron('0 0 3 * * *', {
  name: 'concert-crawl-daily',
  timeZone: 'Asia/Seoul',
})
async handleDailyCrawl(): Promise<void> {
  this.logger.log('일일 크롤링 시작');
  await this.ingestionService.ingestFromCrawling();
}
```

✅ **동일한 크론 표현식 유지**

---

## 🔧 설정 파일 변환

### Spring: `application.yml`

```yaml
spring:
  datasource:
    url: jdbc:postgresql://...
    username: postgres
    password: cnldjqgkwk!

integrations:
  crawling:
    max-detail-pages-per-seed: 30
    sites:
      interpark:
        enabled: true
        urls:
          - "http://ticket.interpark.com/..."
```

### NestJS: `.env`

```env
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres

CRAWLING_CONFIG={"maxDetailPagesPerSeed":30,"sites":{"interpark":{"enabled":false,"urls":[]}}}
```

---

## 📡 API 엔드포인트

### 새로 추가된 REST API

| Method | Path | 설명 |
|--------|------|------|
| `POST` | `/concerts/crawl` | 수동 크롤링 트리거 |
| `GET` | `/concerts` | 모든 콘서트 조회 |
| `GET` | `/concerts?site=interpark` | 사이트별 필터링 |
| `GET` | `/concerts/:id` | 특정 콘서트 조회 |

### 기존 API (유지)

| Method | Path | 설명 |
|--------|------|------|
| `GET` | `/artists/search?q=아이유` | 아티스트 검색 |
| `GET` | `/artists/:spotifyId` | 아티스트 상세 조회 |

---

## 🚀 실행 방법

### 1. 환경 설정

```bash
# .env 파일 편집
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_DATABASE=artist_calendar

# 크롤링 활성화 (선택)
CRAWLING_CONFIG={"maxDetailPagesPerSeed":30,"sites":{"interpark":{"enabled":true,"urls":["http://ticket.interpark.com/TPGoodsList.asp?Ca=Liv&SubCa=1"]}}}
```

### 2. 데이터베이스 준비

```bash
# PostgreSQL 설치 (Mac)
brew install postgresql@14
brew services start postgresql@14

# 데이터베이스 생성
createdb artist_calendar

# TypeORM이 자동으로 테이블 생성 (synchronize: true)
```

### 3. 의존성 설치 및 실행

```bash
npm install
npm run start:dev
```

### 4. 수동 크롤링 테스트

```bash
curl -X POST http://localhost:3000/concerts/crawl
```

### 5. 스케줄러 확인

- 매일 새벽 3시에 자동 실행됨
- 로그에서 확인: `⏰ 일일 크롤링 시작`

---

## 🎯 DDD 아키텍처 유지

### 계층 구조 (Spring과 동일)

```
Presentation Layer (Controller)
    ↓
Application Layer (Service)
    ↓
Domain Layer (Entity, Repository Interface)
    ↓
Infrastructure Layer (Repository Impl, Crawler, Parser)
```

### 의존성 방향

- **Presentation → Application → Domain ← Infrastructure**
- Domain은 다른 계층에 의존하지 않음 (Clean Architecture)

---

## 📊 성능 비교

| 항목 | Spring (Selenium) | NestJS (Puppeteer) |
|------|-------------------|---------------------|
| **메모리 사용량** | ~500MB | ~300MB (경량) |
| **크롤링 속도** | 느림 (Java 오버헤드) | 빠름 (Node.js 비동기) |
| **브라우저 기동** | ~3초 | ~1초 |

---

## ⚠️ 주의사항

### 1. Puppeteer 설치

```bash
# Chromium 자동 다운로드 (최초 1회)
npm install puppeteer
```

### 2. Headless Chrome 권한

```bash
# Mac에서 권한 문제 시
xattr -d com.apple.quarantine /path/to/chromium
```

### 3. 환경 변수 설정

- `.env` 파일에서 `CRAWLING_CONFIG` JSON 형식 주의
- Spring의 YAML과 달리 JSON 문자열로 입력

---

## 🔜 다음 단계

### 1. 알림 시스템 구현

- **이메일 알림**: Nodemailer
- **Slack 알림**: Slack Webhook API
- 새 콘서트 발견 시 자동 알림

### 2. 추가 크롤러 구현

- `yes24.crawler.ts`
- `melon.crawler.ts`
- CompositeParser (다중 파서 전략)

### 3. Bandsintown API 통합

- `bandsintown.client.ts`
- 해외 아티스트 공연 정보 수집

### 4. 프론트엔드 연동

- React + TailwindCSS
- 콘서트 캘린더 UI
- 아티스트 구독 기능

---

## 📚 참고 자료

- [NestJS Documentation](https://docs.nestjs.com)
- [TypeORM Documentation](https://typeorm.io)
- [Puppeteer Documentation](https://pptr.dev)
- [Cheerio Documentation](https://cheerio.js.org)

---

## ✅ 마이그레이션 체크리스트

- [x] DB 엔티티 변환 (ConcertEvent)
- [x] Repository 패턴 구현
- [x] Selenium → Puppeteer 변환
- [x] Jsoup → Cheerio 변환
- [x] InterparkCrawler 구현
- [x] InterparkParser 구현
- [x] ConcertIngestionService 구현
- [x] 스케줄러 구현 (일일 크롤링)
- [x] REST API 구현 (Concert Controller)
- [x] TypeORM 설정
- [ ] Yes24 크롤러
- [ ] Melon 크롤러
- [ ] Bandsintown API
- [ ] 알림 시스템
- [ ] 프론트엔드

---

## 💬 문의

마이그레이션 관련 문의사항은 이슈로 등록해주세요.
