import {QUESTIONS} from '../data/questions';
import type {
  BlockSelection,
  DifficultyFilter,
  QuestionItem,
  SessionRecord,
  UserProgress,
} from '../types/quiz';

const STORAGE_KEY = 'policianacionaltest_progress_v1';
const LEGACY_STORAGE_KEY = 'policiacue_progress_v1';
const VALID_QUESTION_IDS = new Set(QUESTIONS.map((q) => q.id));

export const DEFAULT_PROGRESS: UserProgress = {
  playerName: 'Opositor',
  totalXp: 0,
  dailyStreak: 0,
  lastPracticeDate: null,
  bestAnswerStreak: 0,
  sessionsCompleted: 0,
  totalAnswered: 0,
  totalCorrect: 0,
  mistakeIds: [],
  notes: {},
  history: [],
};

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayIsoDate(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') {
    return DEFAULT_PROGRESS;
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PROGRESS;
    }
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignorar cuota llena en modo privado
  }
}

export function sanitizeProgress(raw: unknown): UserProgress {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_PROGRESS;
  }
  const obj = raw as Record<string, unknown>;

  const mistakeIds = Array.isArray(obj.mistakeIds)
    ? Array.from(
        new Set(
          obj.mistakeIds.filter(
            (id): id is number => typeof id === 'number' && VALID_QUESTION_IDS.has(id),
          ),
        ),
      )
    : [];

  const notes: Record<number, string> = {};
  if (obj.notes && typeof obj.notes === 'object') {
    for (const [key, val] of Object.entries(obj.notes as Record<string, unknown>)) {
      const numId = Number(key);
      if (VALID_QUESTION_IDS.has(numId) && typeof val === 'string' && val.trim()) {
        notes[numId] = val.trim().slice(0, 400);
      }
    }
  }

  const history: SessionRecord[] = Array.isArray(obj.history)
    ? obj.history
        .filter((item): item is SessionRecord => Boolean(item && typeof item === 'object'))
        .slice(0, 30)
    : [];

  return {
    playerName:
      typeof obj.playerName === 'string' && obj.playerName.trim()
        ? obj.playerName.trim().slice(0, 24)
        : 'Opositor',
    totalXp:
      typeof obj.totalXp === 'number' && Number.isFinite(obj.totalXp)
        ? Math.max(0, Math.floor(obj.totalXp))
        : 0,
    dailyStreak:
      typeof obj.dailyStreak === 'number' && Number.isFinite(obj.dailyStreak)
        ? Math.max(0, Math.floor(obj.dailyStreak))
        : 0,
    lastPracticeDate: typeof obj.lastPracticeDate === 'string' ? obj.lastPracticeDate : null,
    bestAnswerStreak:
      typeof obj.bestAnswerStreak === 'number' && Number.isFinite(obj.bestAnswerStreak)
        ? Math.max(0, Math.floor(obj.bestAnswerStreak))
        : 0,
    sessionsCompleted:
      typeof obj.sessionsCompleted === 'number' && Number.isFinite(obj.sessionsCompleted)
        ? Math.max(0, Math.floor(obj.sessionsCompleted))
        : 0,
    totalAnswered:
      typeof obj.totalAnswered === 'number' && Number.isFinite(obj.totalAnswered)
        ? Math.max(0, Math.floor(obj.totalAnswered))
        : 0,
    totalCorrect:
      typeof obj.totalCorrect === 'number' && Number.isFinite(obj.totalCorrect)
        ? Math.max(0, Math.floor(obj.totalCorrect))
        : 0,
    mistakeIds,
    notes,
    history,
  };
}

export function computeNextDailyStreak(prev: UserProgress): {
  dailyStreak: number;
  lastPracticeDate: string;
} {
  const today = getTodayIsoDate();
  const yesterday = getYesterdayIsoDate();

  if (prev.lastPracticeDate === today) {
    return {dailyStreak: Math.max(1, prev.dailyStreak), lastPracticeDate: today};
  }
  if (prev.lastPracticeDate === yesterday) {
    return {dailyStreak: prev.dailyStreak + 1, lastPracticeDate: today};
  }
  return {dailyStreak: 1, lastPracticeDate: today};
}

function shuffleItems<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectSessionQuestions(
  block: BlockSelection,
  difficulty: DifficultyFilter,
  count: number,
  mistakeIds: number[],
): QuestionItem[] {
  let pool: QuestionItem[] = [];

  if (block === 'mistakes') {
    const mistakeSet = new Set(mistakeIds);
    pool = QUESTIONS.filter((q) => mistakeSet.has(q.id));
    if (difficulty !== 'mixto') {
      const filtered = pool.filter((q) => q.difficulty === difficulty);
      if (filtered.length > 0) {
        pool = filtered;
      }
    }
    return shuffleItems(pool).slice(0, count);
  }

  pool = block === 'all' ? [...QUESTIONS] : QUESTIONS.filter((q) => q.block === block);

  if (difficulty !== 'mixto') {
    const byDiff = pool.filter((q) => q.difficulty === difficulty);
    if (byDiff.length >= Math.min(count, 4)) {
      pool = byDiff;
    }
  }

  return shuffleItems(pool).slice(0, count);
}

export function resolveQuestionsByIds(ids: number[]): QuestionItem[] {
  const map = new Map(QUESTIONS.map((q) => [q.id, q]));
  return ids.map((id) => map.get(id)).filter((q): q is QuestionItem => Boolean(q));
}

export function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) {
    return `${secs} s`;
  }
  return `${mins}:${String(secs).padStart(2, '0')} min`;
}
