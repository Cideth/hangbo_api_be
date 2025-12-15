# 🚀 Artist Calendar - 실행 가이드

## 📋 목차

1. [사전 요구사항](#사전-요구사항)
2. [설치 및 설정](#설치-및-설정)
3. [실행 방법](#실행-방법)
4. [API 사용법](#api-사용법)
5. [Vector DB 조회](#vector-db-조회)
6. [문제 해결](#문제-해결)

---

## 사전 요구사항

### 필수 소프트웨어

- **Node.js**: v18 이상
- **npm**: v9 이상
- **MySQL**: v8 이상 (또는 MariaDB)

### Spotify API 계정

1. [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) 접속
2. 새 앱 생성
3. Client ID와 Client Secret 확인

---

## 설치 및 설정

### 1. 프로젝트 클론 및 의존성 설치

```bash
cd /Users/npc/Desktop/projects/artist_calendar
npm install
```

### 2. 환경 변수 설정

`.env` 파일 생성:

```bash
cp .env.example .env
```

`.env` 파일 수정:

```env
# Spotify API
SPOTIFY_CLIENT_ID=your_spotify_client_id_here
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret_here

# Database
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=artist_user
DB_PASSWORD=artist_password
DB_DATABASE=artist_calendar

# Vectra Vector DB (Local file-based)
# No configuration needed - uses ./data/vectra-index
```

### 3. MySQL 데이터베이스 생성

```sql
CREATE DATABASE artist_calendar CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'artist_user'@'localhost' IDENTIFIED BY 'artist_password';
GRANT ALL PRIVILEGES ON artist_calendar.* TO 'artist_user'@'localhost';
FLUSH PRIVILEGES;
```

### 4. Vector DB 디렉토리 생성

```bash
mkdir -p data/vectra-index
```

---

## 실행 방법

### 개발 모드 실행

```bash
npm run start:dev
```

서버가 `http://localhost:3000`에서 실행됩니다.

### 프로덕션 빌드 및 실행

```bash
# 빌드
npm run build

# 실행
npm run start:prod
```

### 백그라운드 실행 (권장)

```bash
# 기존 서버 종료 후 백그라운드 실행
lsof -ti:3000 | xargs kill -9 2>/dev/null
npm run build && npm run start:dev > /tmp/artist-server.log 2>&1 &
```

로그 확인:

```bash
tail -f /tmp/artist-server.log
```

---

## API 사용법

### 1. 서버 상태 확인

```bash
curl http://localhost:3000
```

**응답 예시**:
```
Hello World!
```

### 2. 아티스트 검색 (이름으로)

```bash
# 영문 검색
curl "http://localhost:3000/artists/search?q=IU"

# 한글 검색
curl "http://localhost:3000/artists/search?q=아이유"

# 본명 검색
curl "http://localhost:3000/artists/search?q=이지은"
```

**응답 예시**:
```json
[
  {
    "id": "3HqSLMAZ3g3d5poNaI7GOU",
    "spotifyId": "3HqSLMAZ3g3d5poNaI7GOU",
    "name": "IU",
    "genres": ["k-pop"],
    "popularity": 79,
    "followers": 9482087,
    "imageUrl": "https://i.scdn.co/image/...",
    "images": [...],
    "externalUrls": {
      "spotify": "https://open.spotify.com/artist/3HqSLMAZ3g3d5poNaI7GOU"
    },
    "aliases": ["IU", "iu", "아이유", "이지은"],
    "embeddingText": "IU IU iu 아이유 이지은"
  }
]
```

### 3. 아티스트 상세 조회 (Spotify ID로)

```bash
curl "http://localhost:3000/artists/3HqSLMAZ3g3d5poNaI7GOU"
```

### 4. 다양한 검색 예시

```bash
# BTS 검색
curl "http://localhost:3000/artists/search?q=BTS"
curl "http://localhost:3000/artists/search?q=방탄소년단"

# NewJeans 검색
curl "http://localhost:3000/artists/search?q=NewJeans"
curl "http://localhost:3000/artists/search?q=뉴진스"

# URL 인코딩이 필요한 경우
curl "http://localhost:3000/artists/search?q=$(node -e 'console.log(encodeURIComponent("아이유"))')"
```

---

## Vector DB 조회

### vectra_view.sh 스크립트 사용

#### 1. 실행 권한 부여

```bash
chmod +x vectra_view.sh
```

#### 2. 전체 DB 통계 조회

```bash
./vectra_view.sh
```

**출력 예시**:
```
======================================
🔍 Vectra Vector DB Viewer
======================================

📂 Vector DB Location: ./data/vectra-index

📊 Database Statistics
======================================
Total Artists: 15

🔥 Top 10 Most Popular Artists
======================================

1. 🎤 IU
   🆔 ID: 3HqSLMAZ3g3d5poNaI7GOU
   ⭐ Popularity: 79
   👥 Followers: 9,482,087
   🏷️  Aliases: IU, iu, 아이유, 이지은
   🎵 Genres: k-pop
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
...
```

#### 3. 특정 아티스트 검색

```bash
# 영문 검색
./vectra_view.sh "IU"

# 한글 검색
./vectra_view.sh "아이유"

# 공백 포함 검색
./vectra_view.sh "New Jeans"
```

**출력 예시**:
```
======================================
🔍 Vectra Vector DB Viewer
======================================

🔎 Searching for: 'IU'
======================================
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎤 Name: IU
🆔 Spotify ID: 3HqSLMAZ3g3d5poNaI7GOU
👥 Followers: 9482087
⭐ Popularity: 79
🏷️  Aliases: IU, iu, 아이유, 이지은
🎵 Genres: k-pop

======================================
```

---

## 동작 원리

### 검색 프로세스

```
사용자 검색 ("아이유")
    ↓
1. Vector DB에서 검색 (캐시 확인)
   - HuggingFace 임베딩 모델로 의미 기반 검색
   - "IU", "아이유", "이지은" 모두 유사 벡터로 인식
    ↓
2-A. 캐시 HIT
     → 즉시 반환 (빠름!)

2-B. 캐시 MISS
     ↓
     Spotify API 호출
     ↓
     결과를 Vector DB에 저장
     ↓
     자동 alias 학습 (검색어 "아이유"를 IU의 alias에 추가)
     ↓
     반환
```

### Vector DB 특징

- **저장 위치**: `./data/vectra-index/`
- **임베딩 모델**: `Xenova/all-MiniLM-L6-v2` (HuggingFace)
- **임베딩 차원**: 384차원 → 1536차원으로 패딩
- **유사도 측정**: Cosine Similarity
- **자동 학습**: 검색 쿼리를 상위 결과의 alias에 자동 추가

---

## 문제 해결

### 1. 포트 3000이 이미 사용 중

```bash
# 현재 3000 포트 사용 프로세스 확인
lsof -ti:3000

# 강제 종료
lsof -ti:3000 | xargs kill -9
```

### 2. Spotify API 인증 실패

**에러 메시지**:
```
SPOTIFY_CLIENT_ID와 SPOTIFY_CLIENT_SECRET 값이 설정되지 않았습니다.
```

**해결 방법**:
1. `.env` 파일에 Spotify API 키가 올바르게 설정되었는지 확인
2. Spotify Developer Dashboard에서 키 재확인
3. 서버 재시작

```bash
lsof -ti:3000 | xargs kill -9
npm run start:dev
```

### 3. MySQL 연결 실패

**에러 메시지**:
```
ER_ACCESS_DENIED_ERROR: Access denied for user 'artist_user'@'localhost'
```

**해결 방법**:
1. MySQL이 실행 중인지 확인
2. 데이터베이스와 사용자가 생성되었는지 확인
3. `.env`의 DB 설정이 올바른지 확인

```bash
# MySQL 상태 확인 (macOS)
brew services list | grep mysql

# MySQL 시작
brew services start mysql
```

### 4. Vector DB 초기화

Vector DB 데이터를 완전히 삭제하고 재시작:

```bash
# Vector DB 삭제
rm -rf data/vectra-index

# 서버 재시작 (자동으로 재생성됨)
lsof -ti:3000 | xargs kill -9
npm run start:dev
```

### 5. HuggingFace 모델 다운로드 느림

첫 실행 시 HuggingFace 모델을 다운로드하므로 시간이 걸릴 수 있습니다.

**해결 방법**:
- 로그 확인: `tail -f /tmp/artist-server.log`
- 모델 다운로드 완료까지 대기 (최초 1회만)
- 다운로드 위치: `~/.cache/huggingface/`

### 6. 로그 확인

```bash
# 실시간 로그 확인
tail -f /tmp/artist-server.log

# 최근 100줄 확인
tail -n 100 /tmp/artist-server.log

# 에러만 필터링
tail -f /tmp/artist-server.log | grep ERROR
```

---

## 주요 로그 메시지

### 정상 시작

```
[Nest] INFO [NestFactory] Starting Nest application...
[Nest] INFO [SpotifyAuthService] Spotify access token이 성공적으로 갱신되었습니다.
[Nest] INFO [VectraService] Vectra Vector DB initialized
[Nest] INFO [NestApplication] Nest application successfully started
```

### 아티스트 검색 (캐시 HIT)

```
[Nest] INFO [ArtistSearchService] 아티스트 검색 시작: 아이유
[Nest] INFO [ArtistSearchService] 캐시에서 1명의 아티스트 발견
```

### 아티스트 검색 (캐시 MISS)

```
[Nest] INFO [ArtistSearchService] 아티스트 검색 시작: NewJeans
[Nest] INFO [ArtistSearchService] 캐시 미스 - Spotify API 호출
[Nest] INFO [ArtistSearchService] Spotify에서 10명의 아티스트 발견 - 캐시 저장
```

---

## 추가 정보

### 프로젝트 구조

```
artist_calendar/
├── src/
│   ├── artist/              # 아티스트 도메인
│   │   ├── domain/          # 엔티티, 인터페이스
│   │   ├── application/     # 비즈니스 로직
│   │   ├── infrastructure/  # Vector DB, Spotify API
│   │   └── presentation/    # REST API 컨트롤러
│   ├── spotify/             # Spotify 인증
│   └── main.ts
├── data/
│   └── vectra-index/        # Vector DB 저장소
├── .env                     # 환경 변수
├── vectra_view.sh           # Vector DB 조회 스크립트
└── CLAUDE.md                # 프로젝트 명세
```

### 사용 기술 스택

- **Backend**: NestJS (Node.js)
- **Database**: MySQL (관계형 DB)
- **Vector DB**: Vectra (로컬 파일 기반)
- **Embedding**: HuggingFace Transformers.js
- **API**: Spotify Web API

### 참고 문서

- [Spotify API 문서](https://developer.spotify.com/documentation/web-api)
- [Vectra 문서](https://github.com/Stevenic/vectra)
- [HuggingFace Transformers.js](https://huggingface.co/docs/transformers.js)
- [NestJS 문서](https://docs.nestjs.com)

---

## 다음 단계

1. ✅ 아티스트 검색 기능 완성
2. ⏳ 공연 일정 API 연동 (Bandsintown)
3. ⏳ 알림 시스템 구축 (이메일/Slack)
4. ⏳ 스케줄러 설정 (주기적 공연 정보 수집)

---

**Made with Claude Code** 🤖
