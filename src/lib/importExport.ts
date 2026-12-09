import { computeScanPathsForUnit } from '../data/unitRegistry';
import type { AppPersistedState, DomainType, UnitModule } from '../types/schema';

export function exportFullBackupJson(state: AppPersistedState): string {
  const safeCopy = {
    ...state,
    exportedAt: new Date().toISOString(),
    app: 'SK English Smart v3',
  };
  return JSON.stringify(safeCopy, null, 2);
}

export function exportSentencesAndSrsCsv(state: AppPersistedState, units: UnitModule[]): string {
  const rows: string[][] = [
    ['unitNumber', 'type', 'domain', 'tag', 'korean', 'target', 'status', 'lapses', 'lastScore'],
  ];

  for (const u of units) {
    for (const d of u.speakDrills) {
      const card = state.srsCards[d.id];
      rows.push([
        String(u.unitNumber),
        'speak',
        d.domain,
        d.tag,
        d.korean,
        d.target,
        card?.lastRating ?? 'new',
        String(card?.lapses ?? 0),
        card?.lastScore !== undefined ? String(card.lastScore) : '',
      ]);
    }
  }

  for (const s of state.sentences) {
    rows.push([
      String(s.unitNumber),
      'my_sentence',
      s.domain,
      '내 실무 문장',
      s.koreanNote,
      s.sentence,
      'saved',
      '0',
      '',
    ]);
  }

  return rows
    .map((cols) =>
      cols.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','),
    )
    .join('\n');
}

export function getSampleCsvTemplate(): string {
  return [
    'unitNumber,type,domain,tag,korean,target,wrong,hint',
    '1,speak,b2b,통관,통관 서류가 지금 준비되어 있습니다.,The customs documents are ready right now.,,The customs documents are...',
    '1,trap,b2b,리드타임,귀리 재고가 현재 부족합니다.,Our oat stock is low right now.,Our oat stock low right now.,형용사 앞 be동사 필수',
    '6,speak,b2b,단순현재부정,Dailycer는 토요일에 선적하지 않습니다.,Dailycer doesn\'t ship on Saturdays.,,Dailycer doesn\'t ship...',
  ].join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseCsvLines(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

export interface ImportResult {
  kind: 'full_backup' | 'units';
  backupState?: Partial<AppPersistedState>;
  units?: UnitModule[];
  summary: string;
}

export function parseImportPayload(filename: string, rawText: string): ImportResult {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv') || (!rawText.trim().startsWith('{') && !rawText.trim().startsWith('['))) {
    const rows = parseCsvLines(rawText);
    if (rows.length < 2) {
      throw new Error('CSV에 헤더와 최소 1개 이상의 데이터 행이 필요합니다.');
    }
    const header = rows[0].map((h) => h.toLowerCase());
    const idx = (name: string) => header.indexOf(name.toLowerCase());

    const uMap = new Map<number, UnitModule>();
    let addedCount = 0;

    for (let r = 1; r < rows.length; r++) {
      const cols = rows[r];
      const unitNum = Number(cols[idx('unitNumber')] || 1);
      if (!Number.isFinite(unitNum) || unitNum < 1) continue;

      const type = (cols[idx('type')] || 'speak').toLowerCase();
      const domain: DomainType = (cols[idx('domain')] || 'b2b').toLowerCase() === 'daily' ? 'daily' : 'b2b';
      const tag = cols[idx('tag')] || 'CSV 임포트';
      const korean = cols[idx('korean')] || '';
      const target = cols[idx('target')] || '';
      const wrong = cols[idx('wrong')] || '';
      const hint = cols[idx('hint')] || target.split(' ').slice(0, 3).join(' ') + '...';

      if (!target) continue;

      let unit = uMap.get(unitNum);
      if (!unit) {
        const padded = String(unitNum).padStart(2, '0');
        unit = {
          id: `u${padded}`,
          unitNumber: unitNum,
          section: 'Imported',
          title: `Unit ${unitNum} (Imported)`,
          titleKo: `유닛 ${unitNum} 임포트 드릴`,
          grammarSummary: 'CSV로 추가된 맞춤 드릴입니다.',
          scans: computeScanPathsForUnit(unitNum),
          youtube: { videoId: 'qxKmr8tlFGc', startSec: 0, endSec: 120, clips: [] },
          traps: [],
          chunks: [],
          speakDrills: [],
          outputPrompts: [],
          isCustom: true,
        };
        uMap.set(unitNum, unit);
      }

      if (type === 'trap' && wrong) {
        unit.traps.push({
          id: `csv-trap-${unitNum}-${r}-${Date.now()}`,
          domain,
          tag,
          wrong,
          correct: target,
          korean,
          whyKo: hint || 'CSV에서 가져온 오답 대비 문장입니다.',
        });
      } else {
        unit.speakDrills.push({
          id: `csv-spk-${unitNum}-${r}-${Date.now()}`,
          domain,
          tag,
          korean: korean || target,
          target,
          hint,
          timeLimitSec: 3,
        });
      }
      addedCount += 1;
    }

    if (addedCount === 0) {
      throw new Error('CSV에서 유효한 target 문장을 찾지 못했습니다. 샘플 CSV 형식을 확인해 주세요.');
    }

    return {
      kind: 'units',
      units: Array.from(uMap.values()),
      summary: `CSV에서 ${addedCount}개 드릴(${uMap.size}개 유닛)을 가져왔습니다.`,
    };
  }

  // JSON import: either full backup, single UnitModule, or array of UnitModule
  const parsed = JSON.parse(rawText);

  if (parsed && typeof parsed === 'object' && ('srsCards' in parsed || 'annotations' in parsed)) {
    return {
      kind: 'full_backup',
      backupState: parsed as Partial<AppPersistedState>,
      summary: '전체 학습 백업 데이터(SRS·하이라이트·문장·기록)를 복원했습니다.',
    };
  }

  const unitList: UnitModule[] = Array.isArray(parsed) ? parsed : [parsed];
  const validUnits = unitList.filter(
    (u) => u && typeof u.unitNumber === 'number' && typeof u.title === 'string',
  );
  if (validUnits.length === 0) {
    throw new Error('유효한 Unit JSON 또는 백업 JSON 형식이 아닙니다. CONTENT_SCHEMA.md를 확인해 주세요.');
  }

  const normalized = validUnits.map((u) => ({
    ...u,
    id: u.id || `u${String(u.unitNumber).padStart(2, '0')}`,
    scans: u.scans ?? computeScanPathsForUnit(u.unitNumber),
    traps: u.traps ?? [],
    chunks: u.chunks ?? [],
    speakDrills: u.speakDrills ?? [],
    outputPrompts: u.outputPrompts ?? [],
    isCustom: true,
  }));

  return {
    kind: 'units',
    units: normalized,
    summary: `${normalized.length}개 유닛 JSON을 앱에 추가했습니다.`,
  };
}
