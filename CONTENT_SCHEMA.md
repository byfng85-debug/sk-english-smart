# CONTENT_SCHEMA.md — SK English Smart v3 모듈형 콘텐츠 확장 규격

이 문서는 *Basic Grammar in Use (3rd Ed.)* 스캔본(`public/scans/page_XXXX.jpg`)을 기반으로 신규 유닛 JSON을 추가할 때 **코드 수정 없이 앱에 자동 반영**되도록 보장하는 표준 데이터 규격입니다.

---

## 1. 자동 반영 규칙 (Zero-Code Auto-Discovery)

1. 스캔 이미지 배치:
   - 위치: `public/scans/` (`./scans/` 심볼릭 링크와 동일)
   - 파일명 규칙: `page_{04d}.jpg`
   - 페이지 공식 (Basic Grammar in Use 3판 기준, 2페이지 = 1유닛):
     - **좌측 설명 페이지(홀수)**: `page = 2 * unitNumber + 7` (예: Unit 1 → `page_0009.jpg`, Unit 5 → `page_0017.jpg`)
     - **우측 연습문제(짝수)**: `page = 2 * unitNumber + 8` (예: Unit 1 → `page_0010.jpg`, Unit 5 → `page_0018.jpg`)
2. 유닛 JSON 배치:
   - 위치: `src/data/units/`
   - 파일명 규칙: `u{02d}.json` 또는 `u{03d}.json` (예: `u01.json`, `u06.json`, `u105.json`)
   - `src/data/unitRegistry.ts`가 Vite의 `import.meta.glob('./units/u*.json', { eager: true })`로 **모든 유닛 JSON을 자동 스캔·정렬·검증**하여 앱에 즉시 반영합니다.
3. Google Drive 스캔본 추가 동기화 (무료 `gdrive` CLI 활용):
   ```bash
   python3 scripts/sync-scans-from-drive.py --units 6-15
   ```
4. 런타임 임포트:
   - 앱 내 **[복습 · 분석] → [데이터 임포트/백업]**에서 단일 유닛 JSON, 다중 유닛 JSON 배열, 또는 CSV 파일로 즉시 추가 가능 (IndexedDB에 영구 저장).

---

## 2. 예문 비중 및 도메인 가이드라인

- **70% B2B 식품·곡물 원료 무역 실무 (`domain: "b2b"`)**
  - 유럽 공급사: **Mulder**, **Dailycer**, **CCP**
  - 국내 고객사: **DSF**, **DSC**
  - 핵심 업무 맥락: 그래놀라·귀리(oat flakes / rolled oats) 리드타임, 선적(shipment / ETD / ETA), B/L·COA·통관(customs clearance), 알레르기·교차오염(allergen / cross-contamination / gluten-free), 샘플 검토(sample evaluation), 부재중 회신(out of office / handover).
- **30% 일상 회화 (`domain: "daily"`)**
  - 직장 일상, 출퇴근, 가족/친구, 날씨, 컨디션, 여행 등 자연스러운 구어체 표현.

---

## 3. Unit JSON 스키마 (`UnitModule`)

```json
{
  "id": "u01",
  "unitNumber": 1,
  "section": "Present",
  "title": "am / is / are",
  "titleKo": "be동사 현재형 (상태·신분·축약)",
  "grammarSummary": "주어에 따른 am/is/are와 구어체 축약(I'm, isn't, aren't, that's, there's, here's) 체화",
  "scans": {
    "explanation": "/scans/page_0009.jpg",
    "exercises": "/scans/page_0010.jpg"
  },
  "youtube": {
    "videoId": "qxKmr8tlFGc",
    "startSec": 0,
    "endSec": 145,
    "clips": [
      {
        "id": "u01-yt-1",
        "label": "핵심 문장 쉐도잉 A",
        "startSec": 8,
        "endSec": 26,
        "script": "I'm cold. Can you close the window, please?"
      }
    ]
  },
  "sections": [
    {
      "code": "1A",
      "titleKo": "be동사 기본형 · 주어 수일치",
      "formula": "I am / he·she·it is / we·you·they are",
      "patternEn": "My name is ... / My favorite sports are ...",
      "businessBridgeEn": "The oat flake samples from Mulder are on my desk.",
      "businessBridgeKo": "Mulder에서 온 귀리 샘플들이 제 책상 위에 있습니다.",
      "miniCheck": {
        "promptKo": "복수 주어 + 전치사구 함정",
        "question": "The new granola samples from CCP ___ ready.",
        "options": ["is", "are", "am"],
        "answerIndex": 1,
        "explainKo": "진짜 주어는 복수(samples)이므로 are를 씁니다."
      }
    }
  ],
  "traps": [
    {
      "id": "u01-trap-1",
      "domain": "b2b",
      "tag": "리드타임",
      "sectionRef": "1A · be동사 필수",
      "wrong": "The granola lead time very tight right now.",
      "correct": "The granola lead time is very tight right now.",
      "korean": "지금 그래놀라 리드타임이 매우 빠듯합니다.",
      "whyKo": "형용사(tight) 앞에는 반드시 be동사(is)가 있어야 문장이 성립합니다."
    }
  ],
  "chunks": [
    {
      "id": "u01-chunk-1",
      "domain": "b2b",
      "tag": "선적·B/L",
      "korean": "수정된 선하증권(B/L)은 지금 준비되어 있습니다.",
      "chunks": ["The revised B/L", "is ready", "right now."],
      "answer": "The revised B/L is ready right now.",
      "mutations": [
        {
          "label": "부정문 변형",
          "promptKo": "수정된 B/L이 아직 준비되지 않았습니다.",
          "answer": "The revised B/L isn't ready yet."
        },
        {
          "label": "복수 주어 변형",
          "promptKo": "선적 서류들이 지금 준비되어 있습니다.",
          "answer": "The shipping documents are ready right now."
        }
      ]
    }
  ],
  "speakDrills": [
    {
      "id": "u01-spk-1",
      "domain": "b2b",
      "tag": "공급사·Mulder",
      "korean": "Mulder의 귀리 플레이크 샘플이 지금 제 책상 위에 있습니다.",
      "target": "The oat flake samples from Mulder are on my desk right now.",
      "acceptable": [
        "Mulder's oat flake samples are on my desk right now.",
        "The oat flake samples from Mulder are on my desk."
      ],
      "hint": "The oat flake samples ... are on my desk ...",
      "timeLimitSec": 3
    }
  ],
  "outputPrompts": [
    {
      "id": "u01-out-1",
      "domain": "b2b",
      "situationKo": "국내 고객사(DSF)에 알레르기 프리 라인 상태를 한 줄로 안내해 보세요.",
      "starter": "The oat processing line at Dailycer is...",
      "sample": "The oat processing line at Dailycer is completely free from nut cross-contamination."
    }
  ]
}
```

---

## 4. CSV 임포트 규격 (단일 드릴 빠른 추가용)

기존 CSV 데이터도 아래 헤더 형식으로 즉시 임포트할 수 있습니다:

```csv
unitNumber,type,domain,tag,korean,target,wrong,hint
1,speak,b2b,통관,통관 서류가 지금 준비되어 있습니다.,The customs documents are ready right now.,,The customs documents are...
1,trap,b2b,리드타임,귀리 재고가 부족합니다.,Our oat stock is low.,Our oat stock low.,be동사 누락 주의
```

- `type`: `speak` (3초 즉답 카드) | `trap` (오답 대비 카드)
- `domain`: `b2b` | `daily`
- 기존 유닛 번호와 일치하면 해당 유닛에 자동 병합되며, 없는 유닛 번호면 새 커스텀 유닛으로 자동 생성됩니다.
