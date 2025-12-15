#!/bin/bash

echo "Chroma DB 설치 및 실행 스크립트"
echo ""

# Python이 설치되어 있는지 확인
if ! command -v python3 &> /dev/null
then
    echo "Python3가 설치되어 있지 않습니다. Python을 먼저 설치해주세요."
    exit 1
fi

# pip로 chromadb 설치
echo "Chroma DB 설치 중..."
pip3 install chromadb

# Chroma DB 실행
echo ""
echo "Chroma DB를 포트 8000에서 실행합니다..."
echo "중지하려면 Ctrl+C를 누르세요."
echo ""

chroma run --path ./chroma_data --port 8000
