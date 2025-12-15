# Chroma DB 설정 가이드

## 방법 1: Docker 사용 (권장)

```bash
# Docker 실행 (Colima 사용 시)
colima start

# Chroma DB 실행
docker run -p 8000:8000 chromadb/chroma
```

## 방법 2: Python 직접 설치

```bash
# 1. Chroma 설치
pip3 install chromadb

# 2. Chroma 서버 실행
chroma run --path ./chroma_data --port 8000
```

또는 제공된 스크립트 사용:

```bash
./start-chroma.sh
```

## 방법 3: Chroma 없이 실행 (Spotify API만 사용)

애플리케이션은 Chroma 없이도 작동합니다. 다만:
- ⚠️ 캐싱이 비활성화됨
- ⚠️ 모든 요청이 Spotify API를 직접 호출
- ⚠️ 느린 응답 속도

Chroma 경고는 무시하고 계속 사용할 수 있습니다.

## 확인 방법

Chroma가 실행 중인지 확인:

```bash
curl http://localhost:8000/api/v1/heartbeat
```

정상 응답: `{"nanosecond heartbeat": ...}`
