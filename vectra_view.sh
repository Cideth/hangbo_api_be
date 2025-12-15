#!/bin/bash

# VectorDB 데이터 조회 스크립트
# Usage: ./vectra_view.sh [search_query]

VECTRA_PATH="./data/vectra-index"
API_URL="http://localhost:3000"

echo "======================================"
echo "🔍 Vectra Vector DB Viewer"
echo "======================================"
echo ""

# 검색 쿼리가 제공된 경우
if [ ! -z "$1" ]; then
  QUERY="$1"
  echo "🔎 Searching for: '$QUERY'"
  echo "======================================"

  # URL 인코딩
  ENCODED_QUERY=$(node -e "console.log(encodeURIComponent('$QUERY'))")

  # API 호출
  RESPONSE=$(curl -s "$API_URL/artists/search?q=$ENCODED_QUERY")

  if [ $? -ne 0 ]; then
    echo "❌ Failed to connect to API. Is the server running?"
    exit 1
  fi

  # 결과 파싱
  echo "$RESPONSE" | jq -r '.[] | "
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎤 Name: \(.name)
🆔 Spotify ID: \(.spotifyId)
👥 Followers: \(.followers)
⭐ Popularity: \(.popularity)
🏷️  Aliases: \(.aliases // [] | join(", "))
🎵 Genres: \(.genres // [] | join(", "))
"'

  echo "======================================"
  echo ""
  exit 0
fi

# VectorDB 직접 조회 (Node.js 스크립트 실행)
echo "📂 Vector DB Location: $VECTRA_PATH"
echo ""

cd /Users/npc/Desktop/projects/artist_calendar
node --input-type=module - <<'EOS'
import { LocalIndex } from 'vectra';
import path from 'node:path';

const indexPath = path.join(process.cwd(), 'data', 'vectra-index');
const index = new LocalIndex(indexPath);

const run = async () => {
  if (!(await index.isIndexCreated())) {
    console.log('❌ 인덱스가 아직 생성되지 않았습니다.');
    console.log('서버를 실행하여 데이터베이스를 초기화해주세요.');
    return;
  }

  const items = await index.listItems();

  console.log('📊 Database Statistics');
  console.log('======================================');
  console.log(`Total Artists: ${items.length}`);
  console.log('');

  // 인기도 기준으로 정렬
  const sorted = items
    .filter(item => item.metadata?.popularity !== undefined)
    .sort((a, b) => (b.metadata.popularity || 0) - (a.metadata.popularity || 0));

  console.log('🔥 Top 10 Most Popular Artists');
  console.log('======================================');

  sorted.slice(0, 10).forEach((item, idx) => {
    const metadata = item.metadata || {};
    const aliases = Array.isArray(metadata.aliases) ? metadata.aliases.slice(0, 5) : [];

    console.log(`
${idx + 1}. 🎤 ${metadata.name || 'Unknown'}
   🆔 ID: ${metadata.spotifyId || 'N/A'}
   ⭐ Popularity: ${metadata.popularity || 0}
   👥 Followers: ${(metadata.followers || 0).toLocaleString()}
   🏷️  Aliases: ${aliases.join(', ')}
   🎵 Genres: ${(metadata.genres || []).join(', ')}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  });

  console.log('');
  console.log('💡 Usage:');
  console.log('   ./vectra_view.sh              # Show database statistics');
  console.log('   ./vectra_view.sh "IU"         # Search for specific artist');
  console.log('   ./vectra_view.sh "아이유"     # Works with Korean names');
  console.log('');
};

run().catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
EOS
