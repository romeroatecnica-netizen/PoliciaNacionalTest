export type BlockId =
  | 'constitucional'
  | 'penal'
  | 'seguridad'
  | 'sociales'
  | 'psicotecnicos';

export type BlockSelection = BlockId | 'all' | 'mistakes';

export type DifficultyLevel = 'basico' | 'oficial' | 'avanzado';
export type DifficultyFilter = DifficultyLevel | 'mixto';

export interface BlockMeta {
  id: BlockId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface QuestionItem {
  id: number;
  block: BlockId;
  difficulty: DifficultyLevel;
  reference: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface ChallengePayload {
  v: 1;
  m?: 'beat' | 'open';
  n: string;
  b: BlockSelection;
  d: DifficultyFilter;
  q: number[];
  s: number;
  t: number;
  x: number;
  k: number;
  l: boolean;
  g: number;
}

export interface AnswerRecord {
  questionId: number;
  selectedIndex: number;
  isCorrect: boolean;
  elapsedAtAnswer: number;
  xpGained?: number;
  speedBonus?: boolean;
}

export interface SessionRecord {
  id: string;
  timestamp: string;
  block: BlockSelection;
  correct: number;
  total: number;
  seconds: number;
  xpEarned: number;
  bestStreak: number;
  mode: 'solo' | 'challenge';
  challengerName?: string;
}

export interface UserProgress {
  playerName: string;
  totalXp: number;
  dailyStreak: number;
  lastPracticeDate: string | null;
  bestAnswerStreak: number;
  sessionsCompleted: number;
  totalAnswered: number;
  totalCorrect: number;
  mistakeIds: number[];
  notes: Record<number, string>;
  history: SessionRecord[];
}
