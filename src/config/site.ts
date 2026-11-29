export const CANONICAL_ORIGIN = 'https://policianacionaltest.bastelar.com';
export const CANONICAL_HOME_URL = `${CANONICAL_ORIGIN}/`;
export const SITE_NAME = 'PoliciaNacionalTest';

export interface RankTier {
  level: number;
  title: string;
  minXp: number;
  nextXp: number | null;
}

const RANK_TIERS: RankTier[] = [
  {level: 1, title: 'Aspirante', minXp: 0, nextXp: 150},
  {level: 2, title: 'Opositor Constante', minXp: 150, nextXp: 400},
  {level: 3, title: 'Alumno de Ávila', minXp: 400, nextXp: 800},
  {level: 4, title: 'Policía en Prácticas', minXp: 800, nextXp: 1400},
  {level: 5, title: 'Policía Nacional', minXp: 1400, nextXp: 2300},
  {level: 6, title: 'Oficial de Policía', minXp: 2300, nextXp: 3500},
  {level: 7, title: 'Subinspector', minXp: 3500, nextXp: 5200},
  {level: 8, title: 'Inspector', minXp: 5200, nextXp: null},
];

export function getRankForXp(xp: number): RankTier & {progressPercent: number} {
  const safeXp = Math.max(0, Math.floor(xp));
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (safeXp >= tier.minXp) {
      current = tier;
    }
  }
  if (current.nextXp === null) {
    return {...current, progressPercent: 100};
  }
  const span = Math.max(1, current.nextXp - current.minXp);
  const ratio = ((safeXp - current.minXp) / span) * 100;
  return {
    ...current,
    progressPercent: Math.min(100, Math.max(0, Math.round(ratio))),
  };
}
