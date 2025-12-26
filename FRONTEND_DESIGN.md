# Multimodal RAG Chatbot 프론트엔드 설계서 (React 기반)

## 1. 개요
본 프로젝트는 `백엔드_API_GUIDE.md`를 기반으로, PDF 문서를 분석하고 실시간으로 대화할 수 있는 현대적인 웹 애플리케이션을 구축하는 것을 목표로 합니다.

## 2. 기술 스택
- **Framework**: React 18+ (Vite)
- **Language**: TypeScript
- **UI Library**: Material UI (MUI)
- **State Management**: React Hooks (useState, useEffect)
- **API Interaction**: Axios (REST), Native WebSocket (Streaming)

## 3. UI/UX 설계
### 3.1. 레이아웃 구조
- **Sidebar (Left)**: 
    - API Key 설정 섹션
    - PDF 업로드 및 Job Status 표시 섹션
- **Chat Window (Right/Main)**:
    - 실시간 메시지 스트리밍 인터페이스
    - 인용 이미지(Reference Images) 갤러리 표시

### 3.2. 핵심 사용자 흐름 (Flow)
1. **인증**: 사용자가 `X-API-Key`를 입력합니다.
2. **업로드**: PDF 파일을 업로드하면 `POST /ingest`를 호출하고 `job_id`를 획득합니다.
3. **모니터링**: `job_id`를 사용하여 `GET /ingest/status`를 폴링(Polling)하며 진행 상태를 표시합니다.
4. **채팅**: 상태가 `completed`가 되면 WebSocket을 연결하여 질의응답을 시작합니다.

## 4. 컴포넌트 구조
- `App.tsx`: 전체 상태 관리 및 레이아웃 구성
- `components/Sidebar`: 설정 및 업로드 제어
- `components/ChatContainer`: 메시지 리스트 및 입력창
- `components/MessageItem`: 개별 메시지 (텍스트 및 이미지 렌더링)
- `hooks/useChatStream.ts`: WebSocket 로직을 분리한 커스텀 훅

## 5. 보안 및 최적화
- **API Key**: 브라우저 `localStorage`에 저장하여 재방문 시 편의성 제공 (옵션).
- **스트리밍**: 타이핑 효과와 유사한 UX를 제공하기 위해 토큰 단위 렌더링 최적화.
