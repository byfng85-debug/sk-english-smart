// 100% Free Browser-Native Web Speech API (TTS + STT) + Contraction-Aware LCS Word Diff

export interface DiffToken {
  word: string;
  status: 'match' | 'missing' | 'extra';
}

export interface SpeechEvaluation {
  score: number; // 0..100
  bestTarget: string;
  spoken: string;
  tokens: DiffToken[];
  verdict: 'excellent' | 'close' | 'retry';
}

const CONTRACTION_MAP: Record<string, string> = {
  "i'm": 'i am',
  "you're": 'you are',
  "he's": 'he is',
  "she's": 'she is',
  "it's": 'it is',
  "we're": 'we are',
  "they're": 'they are',
  "isn't": 'is not',
  "aren't": 'are not',
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "can't": 'cannot',
  "won't": 'will not',
  "that's": 'that is',
  "there's": 'there is',
  "here's": 'here is',
  "what's": 'what is',
  "where's": 'where is',
  "who's": 'who is',
  "how's": 'how is',
  "i'll": 'i will',
  "we'll": 'we will',
  "you'll": 'you will',
  "b/l": 'bl',
  '6': 'six',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '10:00': 'ten oclock',
  '7:30': 'seven thirty',
  '8:00': 'eight',
};

function normalizeForCompare(text: string): string[] {
  let cleaned = text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[—–-]/g, ' ')
    .replace(/[^a-z0-9'\s/:]/g, ' ')
    .trim();

  // Expand contractions & normalize common STT number renderings
  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const expanded: string[] = [];
  for (const tok of rawTokens) {
    const mapped = CONTRACTION_MAP[tok];
    if (mapped) {
      expanded.push(...mapped.split(' '));
    } else {
      expanded.push(tok.replace(/^'+|'+$/g, '').replace(/\//g, ''));
    }
  }
  return expanded.filter(Boolean);
}

function lcsWordDiff(targetText: string, spokenText: string): { score: number; tokens: DiffToken[] } {
  const targetNorm = normalizeForCompare(targetText);
  const spokenNorm = normalizeForCompare(spokenText);

  if (targetNorm.length === 0) {
    return { score: 0, tokens: [] };
  }
  if (spokenNorm.length === 0) {
    return {
      score: 0,
      tokens: targetNorm.map((word) => ({ word, status: 'missing' })),
    };
  }

  const m = targetNorm.length;
  const n = spokenNorm.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (targetNorm[i - 1] === spokenNorm[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack LCS to build rich diff tokens
  const tokens: DiffToken[] = [];
  let i = m;
  let j = n;
  let matched = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && targetNorm[i - 1] === spokenNorm[j - 1]) {
      tokens.push({ word: targetNorm[i - 1], status: 'match' });
      matched += 1;
      i -= 1;
      j -= 1;
    } else if (i > 0 && (j === 0 || dp[i - 1][j] >= dp[i][j - 1])) {
      tokens.push({ word: targetNorm[i - 1], status: 'missing' });
      i -= 1;
    } else {
      tokens.push({ word: spokenNorm[j - 1], status: 'extra' });
      j -= 1;
    }
  }
  tokens.reverse();

  const extraCount = n - matched;
  const precision = matched / Math.max(1, n);
  const recall = matched / Math.max(1, m);
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const penalty = Math.max(0, extraCount - 2) * 0.03;
  const score = Math.max(0, Math.min(100, Math.round((f1 - penalty) * 100)));

  return { score, tokens };
}

export function evaluateSpeech(
  spoken: string,
  target: string,
  acceptable: string[] = [],
): SpeechEvaluation {
  const candidates = [target, ...acceptable];
  let best = { score: -1, tokens: [] as DiffToken[], target };

  for (const cand of candidates) {
    const res = lcsWordDiff(cand, spoken);
    if (res.score > best.score) {
      best = { score: res.score, tokens: res.tokens, target: cand };
    }
  }

  const verdict: SpeechEvaluation['verdict'] =
    best.score >= 85 ? 'excellent' : best.score >= 58 ? 'close' : 'retry';

  return {
    score: Math.max(0, best.score),
    bestTarget: best.target,
    spoken,
    tokens: best.tokens,
    verdict,
  };
}

// Browser-native TTS
export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (isTtsSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(
  text: string,
  options: { lang?: 'en-US' | 'en-GB'; rate?: number; onEnd?: () => void } = {},
): void {
  if (!isTtsSupported()) {
    options.onEnd?.();
    return;
  }
  const { lang = 'en-US', rate = 1.0, onEnd } = options;
  window.speechSynthesis.cancel();

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang;
  utter.rate = rate;

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.lang === lang && /natural|google|samantha|daniel|neural/i.test(v.name)) ??
    voices.find((v) => v.lang === lang) ??
    voices.find((v) => v.lang.startsWith('en'));

  if (preferred) {
    utter.voice = preferred;
  }

  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}

// Browser-native STT (SpeechRecognition / webkitSpeechRecognition)
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
}

export function isSttSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export interface SttSession {
  stop: () => void;
  abort: () => void;
}

export function startSpeechRecognition(callbacks: {
  lang?: 'en-US' | 'en-GB';
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onError?: (reason: string) => void;
  onEnd?: () => void;
}): SttSession | null {
  if (!isSttSupported()) {
    callbacks.onError?.('이 브라우저는 Web Speech API 음성 인식을 지원하지 않습니다. 타이핑 모드를 사용해 주세요.');
    return null;
  }

  const w = window as any;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  const recognition: SpeechRecognitionLike = new Ctor();
  recognition.lang = callbacks.lang ?? 'en-US';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = '';

  recognition.onresult = (event: any) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0]?.transcript ?? '';
      if (event.results[i].isFinal) {
        finalTranscript += (finalTranscript ? ' ' : '') + piece;
      } else {
        interim += piece;
      }
    }
    const combined = `${finalTranscript} ${interim}`.trim();
    callbacks.onInterim?.(combined);
    if (finalTranscript.trim()) {
      callbacks.onFinal(finalTranscript.trim());
    }
  };

  recognition.onerror = (event: any) => {
    const code = event?.error ?? 'unknown';
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      callbacks.onError?.('마이크 권한이 거부되었습니다. 브라우저 권한을 허용하거나 타이핑 모드를 이용하세요.');
    } else if (code === 'no-speech') {
      callbacks.onError?.('음성이 감지되지 않았습니다. 다시 눌러 말해 보세요.');
    } else if (code !== 'aborted') {
      callbacks.onError?.(`음성 인식 오류 (${code}). 다시 시도하거나 타이핑 모드를 사용하세요.`);
    }
  };

  recognition.onend = () => {
    callbacks.onEnd?.();
  };

  try {
    recognition.start();
  } catch (err) {
    callbacks.onError?.('마이크 세션을 시작할 수 없습니다.');
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    },
  };
}
