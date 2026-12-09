export type DomainType = 'b2b' | 'daily';

export interface YouTubeClip {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  script: string;
}

export interface UnitYouTube {
  videoId: string;
  startSec: number;
  endSec: number;
  clips: YouTubeClip[];
}

export interface SectionMiniCheck {
  promptKo: string;
  question: string;
  options: string[];
  answerIndex: number;
  explainKo: string;
}

export interface TextbookSectionBridge {
  code: string;             // e.g. "1A", "1B", "1C"
  titleKo: string;          // e.g. "주어별 am/is/are 수일치"
  formula: string;          // e.g. "I am / he·she·it is / we·you·they are"
  patternEn: string;        // Core textbook pattern skeleton
  businessBridgeEn: string; // Real B2B grain trade application
  businessBridgeKo: string;
  miniCheck: SectionMiniCheck;
}

export interface TrapItem {
  id: string;
  domain: DomainType;
  tag: string;
  sectionRef?: string;
  wrong: string;
  correct: string;
  korean: string;
  whyKo: string;
}

export interface ChunkMutation {
  label: string;
  promptKo: string;
  answer: string;
}

export interface ChunkItem {
  id: string;
  domain: DomainType;
  tag: string;
  sectionRef?: string;
  korean: string;
  chunks: string[];
  answer: string;
  mutations: ChunkMutation[];
}

export interface SpeakDrillItem {
  id: string;
  domain: DomainType;
  tag: string;
  sectionRef?: string;
  korean: string;
  target: string;
  acceptable?: string[];
  hint: string;
  timeLimitSec?: number;
}

export interface OutputPromptItem {
  id: string;
  domain: DomainType;
  situationKo: string;
  starter: string;
  sample: string;
}

export interface UnitModule {
  id: string;
  unitNumber: number;
  section: string;
  title: string;
  titleKo: string;
  grammarSummary: string;
  scans: {
    explanation: string;
    exercises: string;
  };
  youtube: UnitYouTube;
  sections?: TextbookSectionBridge[];
  traps: TrapItem[];
  chunks: ChunkItem[];
  speakDrills: SpeakDrillItem[];
  outputPrompts: OutputPromptItem[];
  isCustom?: boolean;
}

// SRS Card State (FSRS-lite + SM-2 hybrid)
export type SrsRating = 'blocked' | 'fuzzy' | 'instant'; // 막힘(1) | 애매함(2) | 1초 즉답(3)

export interface SrsCardState {
  cardId: string;
  unitId: string;
  stabilityDays: number;   // Memory stability in days
  difficulty: number;      // 1.0 (easy) ~ 10.0 (hard)
  easeFactor: number;      // SM-2 ease factor (1.3 ~ 2.8)
  reps: number;            // Consecutive successful recalls
  lapses: number;          // Count of 'blocked' failures
  lastScore?: number;      // Latest STT accuracy 0~100
  lastRating?: SrsRating;
  lastReviewedAt: number;  // Epoch ms
  dueAt: number;           // Epoch ms
}

// Scan Highlighter & Sticky Memo Annotations (normalized 0..1 coordinates)
export type HighlightColor = 'amber' | 'teal' | 'rose';

export interface ScanAnnotation {
  id: string;
  unitId: string;
  pageSide: 'explanation' | 'exercises';
  x: number;       // 0..1 left
  y: number;       // 0..1 top
  w: number;       // 0..1 width
  h: number;       // 0..1 height
  color: HighlightColor;
  note: string;
  expression?: string;
  createdAt: number;
}

export interface SavedSentence {
  id: string;
  unitId: string;
  unitNumber: number;
  promptId?: string;
  domain: DomainType;
  sentence: string;
  koreanNote: string;
  createdAt: number;
}

export interface SavedShadowLoop {
  id: string;
  unitId: string;
  label: string;
  startSec: number;
  endSec: number;
  createdAt: number;
}

export interface StudyLogEntry {
  dateKey: string;         // YYYY-MM-DD
  minutes: number;
  drillsCompleted: number;
  routineCompleted: boolean;
}

export interface UserSettings {
  theme: 'paper' | 'slate';
  ttsLang: 'en-US' | 'en-GB';
  ttsRate: number;         // 0.8 | 1.0 | 1.15
  preferredInput: 'voice' | 'type';
  dailyGoalDrills: number;
  firebaseConfigJson?: string;
  syncPassphrase?: string;
  syncEnabled: boolean;
}

export interface AppPersistedState {
  version: number;
  updatedAt: number;
  srsCards: Record<string, SrsCardState>;
  annotations: ScanAnnotation[];
  sentences: SavedSentence[];
  shadowLoops: SavedShadowLoop[];
  customUnits: UnitModule[];
  studyLogs: Record<string, StudyLogEntry>;
  completedUnitSteps: Record<string, number[]>; // unitId -> [1,2,3,4]
  settings: UserSettings;
}

export type AppView = 'home' | 'study' | 'shadowing' | 'analytics';
