# Firebase Hosting 무료(Spark) 배포 및 실시간 동기화 가이드

SK English Smart v3는 **외부 유료 API 0원**으로 동작하며, 오프라인(IndexedDB) 우선으로 작동합니다.
Galaxy Z Fold 7과 PC 간 실시간 동기화 및 PWA 웹 배포를 원하시면 **Firebase 무료 Spark 플랜**을 연결하세요.

---

## 1. Firebase 프로젝트 생성 (0원 Spark 플랜)

1. [Firebase Console](https://console.firebase.google.com/) 접속 → **프로젝트 추가** (`sk-english-smart`).
2. 요금제가 **Spark (무료)** 인지 확인 (신용카드 불필요).
3. **Firestore Database** → 데이터베이스 만들기 → 프로덕션 모드 → 리전 `asia-northeast3 (서울)` 선택.
4. **웹 앱 등록 (`</>`)** → 생성된 `firebaseConfig` 값 복사.

---

## 2. 앱에 실시간 동기화 연결 (2가지 방법 중 택1)

### 방법 A: 앱 UI에서 바로 입력 (빌드 재실행 불필요)
1. 앱 상단 우측 **[동기화]** 또는 **[복습·분석] → [Firebase 실시간 동기화]** 열기.
2. Firebase Config JSON 붙여넣기 + 본인만의 **동기화 패스프레이즈**(16자 이상, 예: `sk-grain-english-2026-fold7`) 입력 후 저장.
3. Fold 7과 PC에서 동일한 설정·패스프레이즈를 입력하면 SRS 카드, 하이라이트, 내 실무 문장이 실시간 양방향 동기화됩니다.

### 방법 B: `.env.local` 환경변수 고정 (배포 시 기본 내장)
```bash
cp .env.example .env.local
# .env.local에 VITE_FIREBASE_* 값 입력
```

---

## 3. Firebase Hosting 무료 배포

```bash
# 1. Firebase CLI 설치 (최초 1회)
npm install -g firebase-tools

# 2. 로그인 및 프로젝트 연결
firebase login
cp .firebaserc.example .firebaserc
# .firebaserc의 "your-firebase-project-id"를 실제 프로젝트 ID로 변경

# 3. 프로덕션 빌드 & Firestore 규칙 + Hosting 동시 배포
npm run build
firebase deploy --only hosting,firestore:rules
```

---

## 4. Galaxy Z Fold 7 홈 화면에 앱으로 설치 (PWA)

1. 배포된 `https://<project-id>.web.app` 주소를 Fold 7의 **Chrome** 또는 **Samsung Internet**으로 열기.
2. 우측 상단 메뉴 → **홈 화면에 추가 / 앱 설치** 선택.
3. 이후 오프라인 비행기 모드에서도 캐시된 스캔 이미지와 모든 학습·TTS·녹음 기능이 앱처럼 즉시 실행됩니다.

> **무료 Spark 한도 참고**: Hosting 저장용량 10GB / 일일 전송 360MB, Firestore 읽기 50,000건/일 · 쓰기 20,000건/일 (개인 영어 학습 용도로는 한도의 1% 미만 사용).
