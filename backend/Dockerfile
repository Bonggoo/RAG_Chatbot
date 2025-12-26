FROM python:3.11-slim

# 시스템 의존성 설치
# konlpy 구동을 위해 default-jre (Java) 설치가 필수입니다.
RUN apt-get update && apt-get install -y \
    build-essential \
    curl \
    default-jre \
    && rm -rf /var/lib/apt/lists/*

# Java 홈 환경변수 설정 (필요한 경우)
ENV JAVA_HOME="/usr/lib/jvm/default-java"

# Poetry 설치
ENV POETRY_VERSION=1.8.3
RUN curl -sSL https://install.python-poetry.org | python3 - 
ENV PATH="/root/.local/bin:$PATH"

WORKDIR /app

# Poetry 설정: 가상환경 생성 방지 (도커 자체가 격리된 환경이므로)
RUN poetry config virtualenvs.create false

# 의존성 파일 복사 및 설치
COPY pyproject.toml poetry.lock* ./
RUN poetry install --no-interaction --no-ansi --no-root

# 소스 코드 복사
COPY . .

# 패키지 설치 (패키지 모드인 경우)
RUN poetry install --no-interaction --no-ansi

# 포트 설정
EXPOSE 8000

# 실행 명령
CMD ["uvicorn", "src.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
