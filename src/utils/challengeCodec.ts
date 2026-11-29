import {CANONICAL_ORIGIN} from '../config/site';
import {BLOCK_MAP, QUESTIONS} from '../data/questions';
import type {BlockSelection, ChallengePayload, DifficultyFilter} from '../types/quiz';

const VALID_QUESTION_IDS = new Set(QUESTIONS.map((q) => q.id));
const VALID_BLOCKS = new Set<BlockSelection>([
  'all',
  'mistakes',
  'constitucional',
  'penal',
  'seguridad',
  'sociales',
  'psicotecnicos',
]);
const VALID_DIFFICULTIES = new Set<DifficultyFilter>(['mixto', 'basico', 'oficial', 'avanzado']);

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(token: string): Uint8Array {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeChallenge(payload: ChallengePayload): string {
  const clean: ChallengePayload = {
    v: 1,
    m: payload.m === 'open' ? 'open' : 'beat',
    n: (payload.n || 'Opositor').trim().slice(0, 24) || 'Opositor',
    b: VALID_BLOCKS.has(payload.b) ? payload.b : 'all',
    d: VALID_DIFFICULTIES.has(payload.d) ? payload.d : 'mixto',
    q: payload.q.filter((id) => VALID_QUESTION_IDS.has(id)).slice(0, 15),
    s: Math.max(0, Math.min(15, Math.floor(payload.s))),
    t: Math.max(1, Math.min(3600, Math.floor(payload.t))),
    x: Math.max(0, Math.min(5000, Math.floor(payload.x))),
    k: Math.max(0, Math.min(15, Math.floor(payload.k))),
    l: Boolean(payload.l),
    g: Math.max(1, Math.min(999, Math.floor(payload.g || 1))),
  };

  const json = JSON.stringify(clean);
  const bytes = new TextEncoder().encode(json);
  return toBase64Url(bytes);
}

export function decodeChallengeFromHash(hash: string): ChallengePayload | null {
  if (!hash) {
    return null;
  }
  const match = hash.match(/c=([A-Za-z0-9_-]+)/);
  if (!match || !match[1]) {
    return null;
  }

  try {
    const bytes = fromBase64Url(match[1]);
    const json = new TextDecoder().decode(bytes);
    const raw = JSON.parse(json) as Partial<ChallengePayload>;

    if (!raw || raw.v !== 1 || !Array.isArray(raw.q)) {
      return null;
    }

    const uniqueValidIds: number[] = [];
    const seen = new Set<number>();
    for (const id of raw.q) {
      if (typeof id === 'number' && VALID_QUESTION_IDS.has(id) && !seen.has(id)) {
        seen.add(id);
        uniqueValidIds.push(id);
      }
    }

    if (uniqueValidIds.length === 0) {
      return null;
    }

    const total = uniqueValidIds.length;
    return {
      v: 1,
      m: raw.m === 'open' ? 'open' : 'beat',
      n: typeof raw.n === 'string' && raw.n.trim() ? raw.n.trim().slice(0, 24) : 'Opositor',
      b: raw.b && VALID_BLOCKS.has(raw.b) ? raw.b : 'all',
      d: raw.d && VALID_DIFFICULTIES.has(raw.d) ? raw.d : 'mixto',
      q: uniqueValidIds,
      s: typeof raw.s === 'number' ? Math.max(0, Math.min(total, Math.floor(raw.s))) : 0,
      t: typeof raw.t === 'number' ? Math.max(1, Math.min(3600, Math.floor(raw.t))) : 60,
      x: typeof raw.x === 'number' ? Math.max(0, Math.min(5000, Math.floor(raw.x))) : 0,
      k: typeof raw.k === 'number' ? Math.max(0, Math.min(total, Math.floor(raw.k))) : 0,
      l: Boolean(raw.l),
      g: typeof raw.g === 'number' ? Math.max(1, Math.min(999, Math.floor(raw.g))) : 1,
    };
  } catch {
    return null;
  }
}

export function getBlockLabel(selection: BlockSelection): string {
  if (selection === 'all') {
    return 'Todos los bloques';
  }
  if (selection === 'mistakes') {
    return 'Repaso de fallos';
  }
  return BLOCK_MAP[selection].label;
}

export function buildCanonicalChallengeUrl(payload: ChallengePayload): string {
  const token = encodeChallenge(payload);
  return `${CANONICAL_ORIGIN}/#c=${token}`;
}

export function buildWhatsAppChallengeUrl(
  payload: ChallengePayload,
  isRematch: boolean,
): string {
  const challengeUrl = buildCanonicalChallengeUrl(payload);
  const blockLabel = getBlockLabel(payload.b);
  const total = payload.q.length;

  let text = '';
  if (payload.m === 'open') {
    text = `🎯 Reto en PoliciaNacionalTest (${blockLabel}): ${payload.n} te desafía a este juego de ${total} preguntas tipo test de Policía Nacional. ¡Juega la misma ronda y envíame tu marca! Entra aquí: ${challengeUrl}`;
  } else if (isRematch) {
    text = `🔥 Revancha en PoliciaNacionalTest (Ronda #${payload.g}): ${payload.n} ha hecho ${payload.s}/${total} aciertos en ${payload.t} s (+${payload.x} XP, racha ${payload.k}) en ${blockLabel}. ¿Superas esa marca? ${challengeUrl}`;
  } else {
    text = `🚔 Reto en PoliciaNacionalTest — Juego Test Policía Nacional: ${payload.n} ha logrado ${payload.s}/${total} aciertos en ${payload.t} s (+${payload.x} XP, racha ${payload.k}) en ${blockLabel}. ¿Superas la marca con exactamente las mismas preguntas? Entra aquí: ${challengeUrl}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export type DuelOutcome = 'win' | 'loss' | 'tie';

export function compareDuelResult(
  userCorrect: number,
  userSeconds: number,
  challengerCorrect: number,
  challengerSeconds: number,
): DuelOutcome {
  if (userCorrect > challengerCorrect) {
    return 'win';
  }
  if (userCorrect < challengerCorrect) {
    return 'loss';
  }
  if (userSeconds < challengerSeconds) {
    return 'win';
  }
  if (userSeconds > challengerSeconds) {
    return 'loss';
  }
  return 'tie';
}
