# **전체 구조 요약**

1. 사용자가 좋아하는 아티스트 선택
2. Spotify Artist ID 또는 직접 검색으로 아티스트 매핑
3. 공연 API(Bandsintown 등)에서 내한 공연 일정 수집
4. Vector DB에 아티스트 메타데이터 캐싱
5. 주기적 스케줄러(크론)로 한국 공연 여부 확인
6. 새로운 공연이 발견되면 사용자에게 알림 (이메일/푸시 등)

---

# **🏗️ 아키텍처 (DDD 기반)**

## **현재 구현 상태**

### **아티스트 검색 시스템 (완료)**

```
GET /artists/search?q=아티스트명
GET /artists/:spotifyId
```

**동작 흐름:**
1. 사용자가 아티스트 검색 요청
2. Vector DB(Vectra)에서 먼저 검색 (캐시 조회)
   - HuggingFace multilingual sentence transformer로 의미 기반 검색
   - "IU", "아이유", "이지은" 모두 같은 아티스트를 찾을 수 있음
3. 캐시에 없으면 Spotify API 호출
4. Spotify API 응답을 Vector DB에 저장 (자동 alias 학습)
5. 아티스트 상세 정보 반환 (Spotify Artist API 사용)

**DDD 레이어 구조:**
```
src/artist/
├── domain/                    # 도메인 계층
│   ├── artist.entity.ts       # Artist 엔티티
│   └── artist.repository.interface.ts
├── application/               # 애플리케이션 계층
│   └── artist-search.service.ts  # 통합 검색 로직
├── infrastructure/            # 인프라 계층
│   ├── vectra.service.ts      # Vector DB 연결 (Vectra)
│   ├── artist.repository.ts   # Repository 구현
│   └── spotify-artist.service.ts  # Spotify API 클라이언트
└── presentation/              # 프레젠테이션 계층
    ├── artist.controller.ts   # REST API 컨트롤러
    └── dto/
        └── artist-search.dto.ts
```

---

# **🔨**

# **MVP 구성 요소**

## **00) 선행 작업 (MVP 핵심 기능)**

### **1. 내가 좋아하는 아티스트를 선택 ✅ 완료**

- **검색 API**: `GET /artists/search?q=아티스트명`
- **상세 조회**: `GET /artists/:spotifyId`
- Spotify Artist ID 기반 검색 및 매핑
- 선택한 아티스트는 내부 Vector DB(Chroma)에 자동 캐싱
- OAuth 2.0 Client Credentials Flow로 자동 토큰 관리

### **2. 선택한 아티스트 콘서트 일정 안내**

- Bandsintown 등 공연 API에서 일정 가져오기
- 국가 필터: KR (한국 공연만 표시)
- 신규 일정 발견 시 → 즉시 알림
- 알림 방법:
  - 이메일
  - Slack Webhook
  - 모바일 푸시 (추가 가능)

### **3. 알림 기능 (가장 중요한 MVP 기능)**

- “새 공연이 등록되었을 때”를 기준으로 Trigger
- 공연명 / 장소 / 날짜 / 티켓 링크 포함
- 공연이 추가되면 DB 기록 후 사용자에게 알림 발송

---

# **📡**

# **데이터 수집 설계 (요약)**

### **🎟**

### **공연 API**

- 1순위: **Bandsintown API**
- 2순위: Songkick API(파트너 승인 시)
- 3순위: 국내 티켓 사이트 크롤링(최후 수단)

### **🎧**

### **스트리밍 데이터**

- Spotify Artist ID를 기준으로 아티스트 식별 통합
- 아티스트 벡터 정보는 Vector DB에 캐싱해 빠르게 조회

### **🕑**

### **스케줄러**

- Supabase cron / Cloudflare Scheduler / Vercel Cron
- 1일 1회 or 3시간 간격 주기로 공연 데이터 검사

---

# **🧠 Vector DB & Semantic Search (의미 기반 검색)**

## **현재 구현 상태 ✅**

### **1. Vector DB: Vectra (로컬 파일 기반)**

- **라이브러리**: `vectra` (파일 기반 Vector DB)
- **저장 위치**: `./data/vectra-index/`
- **임베딩 차원**: 1536 dimensions
- **장점**:
  - 서버 불필요 (파일 기반)
  - 빠른 검색 속도
  - 설정 간단

### **2. Semantic Embedding: HuggingFace Transformers.js**

**사용 모델**: `Xenova/all-MiniLM-L6-v2`
- 무료 오픈소스 모델
- 다국어 지원 (한글 ↔ 영문)
- 로컬 실행 (API 비용 없음)
- 경량, 빠른 속도

**동작 원리**:
```
"IU" → [0.23, -0.45, 0.12, ...] (1536 차원 벡터)
"아이유" → [0.21, -0.43, 0.15, ...] (유사한 벡터!)
"이지은" → [0.19, -0.41, 0.13, ...] (유사한 벡터!)
```

### **3. Alias 자동 학습 시스템**

**동적 학습 로직**:
1. 사용자가 "아이유"로 검색
2. Spotify API가 "IU"를 1순위로 반환
3. 시스템이 IU의 alias에 "아이유" 자동 추가
4. 다음부터 "아이유" 검색 시 캐시에서 즉시 반환

**검증 결과**:
```bash
# 모든 검색이 동일한 IU 아티스트를 반환
GET /artists/search?q=IU       → IU (9,482,087 followers) ✅
GET /artists/search?q=아이유    → IU (9,482,087 followers) ✅
GET /artists/search?q=이지은    → IU (9,482,087 followers) ✅

# IU의 저장된 aliases
["IU", "iu", "이지은", "아이유"]
```

### **4. 주요 코드 변경사항**

#### **vectra.service.ts** (Vector DB 서비스)
```typescript
// HuggingFace multilingual sentence transformer 로드
this.embedder = await pipeline(
  'feature-extraction',
  'Xenova/all-MiniLM-L6-v2',
);

// 의미 기반 임베딩 생성
private async generateEmbedding(text: string): Promise<number[]> {
  const output = await this.embedder(text, {
    pooling: 'mean',
    normalize: true,
  });
  return Array.from(output.data) as number[];
}
```

#### **artist.repository.ts** (Alias 관리)
```typescript
// 기존 alias도 확인하여 쿼리와 비교
const existingAliases = Array.isArray(artist.aliases) ? artist.aliases : [];

const queryLooksRelated =
  (!!queryLower && nameLower?.includes(queryLower)) ||
  (!!querySlug && !!nameSlug && nameSlug.includes(querySlug)) ||
  (!!queryLower && existingAliasesLower.some(a => a.includes(queryLower))) ||
  (!!querySlug && existingAliasesSlugs.some(a => a.includes(querySlug)));

// 첫 번째 검색 결과에 쿼리를 alias로 추가
const isTopResult = targetSpotifyId && artist.spotifyId === targetSpotifyId;
if (queryLooksRelated || isTopResult) {
  aliases.add(query);
}
```

#### **artist-search.service.ts** (결과 정렬)
```typescript
// Spotify API와 동일하게 정렬
const sorted = cachedArtists.sort((a, b) => {
  // 1순위: popularity (높은 순)
  if (b.popularity !== a.popularity) {
    return b.popularity - a.popularity;
  }
  // 2순위: followers (높은 순)
  return (b.followers || 0) - (a.followers || 0);
});
```

### **5. VectorDB 조회 도구**

**사용법**:
```bash
# DB 통계 및 인기 아티스트 Top 10 조회
./vectra_view.sh

# 특정 아티스트 검색
./vectra_view.sh "IU"
./vectra_view.sh "아이유"
```

### **6. 해결된 문제들**

#### **문제 1: Alias가 계속 삭제됨**
**원인**: spread operator 순서 문제
```typescript
// ❌ 잘못된 코드 (metadata가 aliases를 덮어씀)
metadata: {
  aliases: Array.from(aliases),
  ...artist.metadata,  // 이게 aliases를 덮어씀!
}

// ✅ 수정된 코드
metadata: {
  ...artist.metadata,  // 먼저 spread
  aliases: Array.from(aliases),  // 그 다음 override
}
```

#### **문제 2: 잘못된 아티스트에 alias 추가됨**
**원인**: `allowHangulToAscii` 로직이 너무 광범위
**해결**: 로직 제거하고 `isTopResult` 체크로 대체

#### **문제 3: Vector 검색이 의미를 이해하지 못함**
**원인**: 단순 hash 기반 임베딩 사용
**해결**: HuggingFace multilingual sentence transformer 적용

#### **문제 4: 캐시 결과가 Spotify와 다른 순서**
**원인**: 캐시 결과를 정렬하지 않음
**해결**: popularity, followers 기준으로 정렬 추가

#### **문제 5: embeddingText에 너무 많은 정보**
**원인**: 장르, 키워드까지 포함하여 핵심 alias 검색 약화
**해결**: 아티스트명과 주요 alias만 포함하도록 단순화

### **7. 패키지 설치**

```bash
npm install @xenova/transformers
```

### **8. 환경 변수**

Vector DB는 로컬 파일 기반이므로 별도 설정 불필요:
```env
# Vectra Vector DB (Local file-based)
# No configuration needed - uses ./data/vectra-index
```

---
