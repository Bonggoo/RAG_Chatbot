# 🐳 Docker 배포 가이드

이 프로젝트는 Docker와 Docker Compose를 사용하여 프론트엔드(Next.js)와 백엔드(FastAPI)를 손쉽게 실행할 수 있도록 구성되어 있습니다.

## 📋 전제 조건

- **Docker Desktop**이 설치되어 있어야 합니다. ([설치 링크](https://www.docker.com/products/docker-desktop/))
- 프로젝트 루트 디렉토리에서 터미널을 열어주세요.

## 🚀 실행 방법

### 1. 서비스 시작
다음 명령어를 실행하여 이미지를 빌드하고 컨테이너를 시작합니다:

```bash
docker compose up --build
```

- `--build`: 코드가 변경되었을 때 이미지를 새로 빌드합니다.
- 처음 실행 시 의존성 설치 등으로 인해 시간이 다소 소요될 수 있습니다.

### 2. 접속 확인
- **프론트엔드**: [http://localhost:3000](http://localhost:3000)
- **백엔드 API 문서**: [http://localhost:8000/docs](http://localhost:8000/docs)

### 3. 서비스 종료
실행 중인 터미널에서 `Ctrl + C`를 누르거나, 다른 터미널에서 다음 명령어를 실행합니다:

```bash
docker compose down
```

## ⚙️ 설정 가이드

### 환경 변수 (.env)
백엔드 설정은 `backend/.env` 파일에서 관리합니다. Google API Key 등이 올바르게 설정되어 있는지 확인해주세요.

### API URL 변경
`docker-compose.yml` 파일의 `frontend` 서비스 아래 `args` 섹션에서 API 주소를 변경할 수 있습니다.

```yaml
frontend:
  build:
    args:
      NEXT_PUBLIC_API_URL: http://your-domain.com:8000
```

> **주의**: 프론트엔드(Next.js)의 환경 변수는 **빌드 시점(Build Time)**에 주입됩니다. URL을 변경했다면 반드시 `docker compose up --build`를 통해 이미지를 다시 빌드해야 적용됩니다.

### 데이터 영속성 (Volumes)
다음 경로의 데이터는 컨테이너가 재시작되어도 유지됩니다:
- `backend/chroma_db`: 벡터 데이터베이스 저장소
- `backend/data`: 업로드된 파일 및 인덱스 데이터

## 🛠 문제 해결

**Q. `docker-compose: command not found` 오류가 발생해요.**
- 최신 Docker 버전에서는 하이픈 없이 `docker compose`를 사용합니다. 구버전을 사용 중이라면 `docker-compose`로 시도해보세요.

**Q. API 요청이 실패해요.**
- 브라우저 개발자 도구(F12) > Network 탭에서 요청 URL이 `http://localhost:8000`으로 잘 가고 있는지 확인하세요.
- CORS 오류가 발생한다면 `backend/src/api/main.py`의 `origins` 설정을 확인하세요.
