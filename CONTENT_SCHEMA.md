# CONTENT_SCHEMA.md — SK English Smart v3 모듈형 콘텐츠 확장 규격

이 문서는 *Basic Grammar in Use (3rd Ed.)* 커리큘럼을 기반으로 신규 유닛 JSON(`src/data/units/uXX.json`)을 추가할 때 **코드 수정 없이 앱에 자동 반영**되도록 보장하는 표준 데이터 규격입니다.

> **참고**: Google Drive 스캔본은 새 유닛 JSON을 작성할 때만 로컬 참고용(`reference_scans/`, `.gitignore` 처리됨)으로 활용하며, 앱 화면 및 배포 번들에는 포함하지 않습니다.

---

## 1. 자동 반영 규칙 (Zero-Code Auto-Discovery)

1. 신규 유닛 작성 참고용 페이지 내려받기 (선택 · 로컬 전용):
   ```bash
   python3 scripts/sync-scans-from-drive.py --units 6-15
   ```
2. 유닛 JSON 배치:
   - 위치: `src/data/units/`
   - 파일명 규칙: `u{02d}.json` 또는 `u{03d}.json` (예: `u01.json`, `u06.json`, `u105.json`)
   - `src/data/unitRegistry.ts`가 Vite의 `import.meta.glob('./units/u*.json', { eager: true })`로 **모든 유닛 JSON을 자동 스캔·정렬**하여 앱에 즉시 반영합니다.
3. 런타임 임포트:
   - 앱 내 **[복습 · 분석] → [백업 · 임포트]**에서 단일 유닛 JSON, 다중 유닛 JSON 배열, 또는 CSV 파일로 즉시 추가 가능 (IndexedDB 영구 저장).

---

## 2. 예문 비중 및 도메인 가이드라인

- **70% B2B 식품·곡물 원료 무역 실무 (`domain: "b2b"`)**
  - 유럽 공급사: **Mulder**, **Dailycer**, **CCP**
  - 국내 고객사: **DSF**, **DSC**
  - 핵심 업무 맥락: 그래놀라·귀리(oat flakes / rolled oats) 리드타임, 선적(shipment / ETD / ETA), B/L·COA·통관(customs clearance), 알레르기·교차오염(allergen / cross-contamination / gluten-free), 샘플 검토(sample evaluation), 부재중 회신(out of office / handover).
- **30% 일상 회화 (`domain: "daily"`)**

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
  "youtube": {
    "videoId": "qxKmr8tlFGc",
    "startSec": 0,
    "endSec": 140,
    "clips": [
      {
        "id": "u01-yt-1",
        "label": "Part A · 기본 상태·소개",
        "startSec": 5,
        "endSec": 42,
        "script": "My name is Lisa. I'm 22. I'm not married."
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
      "tag": "B/L·선적",
      "sectionRef": "1A · 복수 주어 are",
      "korean": "수정된 B/L과 COA가 지금 준비되어 있습니다.",
      "chunks": ["The revised B/L and COA", "are ready", "right now."],
      "answer": "The revised B/L and COA are ready right now.",
      "mutations": [
        {
          "label": "부정문 변형",
          "promptKo": "수정된 B/L이 아직 준비되지 않았습니다.",
          "answer": "The revised B/L isn't ready yet."
        }
      ]
    }
  ],
  "speakDrills": [
    {
      "id": "u01-spk-1",
      "domain": "b2b",
      "tag": "Mulder·리드타임",
      "sectionRef": "1A · 단수 is",
      "korean": "Mulder의 그래놀라 리드타임은 현재 6주입니다.",
      "target": "Mulder's granola lead time is six weeks right now.",
      "acceptable": ["Mulder's granola lead time is 6 weeks right now."],
      "hint": "Mulder's granola lead time is ... right now.",
      "timeLimitSec": 3
    }
  ],
  "outputPrompts": [
    {
      "id": "u01-out-1",
      "domain": "b2b",
      "situationKo": "DSF 또는 DSC 담당자에게 선적·샘플 상태를 한 줄로 보고해 보세요.",
      "starter": "The revised shipment schedule from Mulder is...",
      "sample": "The revised shipment schedule from Mulder is ready."
    }
  ]
}
```
