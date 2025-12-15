# Artist Calendar

아티스트 공연 일정 알림 서비스

## 🚀 빠른 시작

### 1. 환경 변수 설정

`.env` 파일에 Spotify API 키 설정:

```env
SPOTIFY_CLIENT_ID=your_client_id
SPOTIFY_CLIENT_SECRET=your_client_secret
```

### 2. Docker Compose로 DB 실행

```bash
# Chroma DB와 MariaDB 실행
docker-compose up -d

# 상태 확인
docker-compose ps

# 로그 확인
docker-compose logs -f
```

### 3. 애플리케이션 실행

```bash
# 의존성 설치
npm install

# 개발 모드 실행
npm run start:dev
```

## 📦 서비스 구성

### Docker Compose Services

- **Chroma DB** (Vector Database)
  - Port: 8000
  - 아티스트 메타데이터 캐싱용

- **MariaDB**
  - Port: 3306
  - 사용자, 공연 일정 등 저장용

### 접속 정보

```
MariaDB:
- Host: localhost:3306
- Database: artist_calendar
- User: artist_user
- Password: artist_password

Chroma DB:
- URL: http://localhost:8000
```

## 🎯 API 엔드포인트

### 아티스트 검색
```
GET /artists/search?q=아티스트명
```

**응답 예시:**
```json
[
  {
    "id": "spotify_id",
    "spotifyId": "spotify_id",
    "name": "BTS",
    "genres": ["k-pop"],
    "popularity": 87,
    "imageUrl": "https://i.scdn.co/image/...",
    "followers": 81612821,
    "externalUrls": {
      "spotify": "https://open.spotify.com/artist/..."
    }
  }
]
```

### 아티스트 상세 정보
```
GET /artists/:spotifyId
```

## 🏗️ 아키텍처

DDD(Domain-Driven Design) 기반:

```
src/artist/
├── domain/           # 비즈니스 로직과 엔티티
├── application/      # 유스케이스 및 서비스 조정
├── infrastructure/   # 외부 서비스 연동 (Spotify, Vector DB)
└── presentation/     # API 컨트롤러 및 DTO
```

### 데이터 흐름

1. **검색 요청** → Vector DB(Chroma) 캐시 확인
2. **캐시 미스** → Spotify API 호출
3. **결과 저장** → Vector DB에 캐싱
4. **응답 반환** → 아티스트 정보 (사진 포함)

## 🛠️ 기술 스택

- **Framework**: NestJS
- **Vector DB**: Chroma (Docker)
- **Database**: MariaDB (Docker)
- **External API**: Spotify Web API
- **Language**: TypeScript

## 📝 유용한 명령어

```bash
# Docker Compose
docker-compose up -d          # 백그라운드 실행
docker-compose down           # 중지 및 제거
docker-compose restart        # 재시작
docker-compose logs chroma    # Chroma 로그
docker-compose logs mariadb   # MariaDB 로그

# 애플리케이션
npm run start:dev    # 개발 모드
npm run build        # 빌드
npm run start:prod   # 프로덕션 모드
npm run lint         # 린트 검사
```

## 🧪 테스트 API

```bash
# 아티스트 검색
curl "http://localhost:3000/artists/search?q=BTS"

# 특정 아티스트 조회
curl "http://localhost:3000/artists/3Nrfpe0tUJi4K4DXYWgMUX"
```

## 📖 자세한 정보

- [claude.md](claude.md) - 프로젝트 전체 구조 및 진행 상황
- [chroma-setup.md](chroma-setup.md) - Vector DB 설정 가이드
# hangbo_api_be
