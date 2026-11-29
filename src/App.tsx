import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Heart,
  Link2,
  MessageCircle,
  Play,
  Printer,
  RotateCcw,
  Shield,
  Shuffle,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {AffiliateStrip} from './components/AffiliateStrip';
import {MediaNetSlot} from './components/MediaNetSlot';
import {JuegoRutaSvg} from './components/JuegoRutaSvg';
import {PrintSummarySheet} from './components/PrintSummarySheet';
import {ProgressBackupPanel} from './components/ProgressBackupPanel';
import {SeoEditorialSection} from './components/SeoEditorialSection';
import {CANONICAL_HOME_URL, CANONICAL_ORIGIN, getRankForXp} from './config/site';
import {BLOCK_MAP, BLOCKS, QUESTIONS} from './data/questions';
import type {
  AnswerRecord,
  BlockSelection,
  ChallengePayload,
  DifficultyFilter,
  QuestionItem,
  SessionRecord,
  UserProgress,
} from './types/quiz';
import {
  buildCanonicalChallengeUrl,
  buildWhatsAppChallengeUrl,
  compareDuelResult,
  decodeChallengeFromHash,
  encodeChallenge,
  getBlockLabel,
} from './utils/challengeCodec';
import {soundFx} from './utils/soundFx';
import {
  computeNextDailyStreak,
  DEFAULT_PROGRESS,
  formatSeconds,
  loadProgress,
  resolveQuestionsByIds,
  saveProgress,
  selectSessionQuestions,
} from './utils/storage';

type Phase = 'setup' | 'playing' | 'summary';
type SetupTab = 'train' | 'challenge';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const SESSION_LENGTH_OPTIONS = [6, 8, 10] as const;
const MAX_HEARTS = 3;
const SPEED_BONUS_SECONDS = 10;

const DIFFICULTY_LABELS: Record<DifficultyFilter, string> = {
  mixto: 'Mixta',
  basico: 'Básico',
  oficial: 'Oficial',
  avanzado: 'Avanzado',
};

export default function App() {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [phase, setPhase] = useState<Phase>('setup');
  const [setupTab, setSetupTab] = useState<SetupTab>('train');

  // Configuración de sesión y reto
  const [selectedBlock, setSelectedBlock] = useState<BlockSelection>('all');
  const [sessionLength, setSessionLength] = useState<number>(8);
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('mixto');
  const [heartsEnabled, setHeartsEnabled] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(false);

  // Lote pre-generado para "Enviar reto por enlace" inmediato sin tener que jugar antes
  const [draftChallengeSeed, setDraftChallengeSeed] = useState<number>(0);

  // Estado de ronda activa
  const [sessionQuestions, setSessionQuestions] = useState<QuestionItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [lifelinesLeft, setLifelinesLeft] = useState<number>(1);
  const [currentStreak, setCurrentStreak] = useState<number>(0);
  const [bestSessionStreak, setBestSessionStreak] = useState<number>(0);
  const [sessionXp, setSessionXp] = useState<number>(0);
  const [lastFeedbackPop, setLastFeedbackPop] = useState<{
    isCorrect: boolean;
    xpGained: number;
    speedBonus: boolean;
    comboBonus: number;
    earnedLifeline: boolean;
  } | null>(null);
  const [heartsLeft, setHeartsLeft] = useState<number>(MAX_HEARTS);
  const [outOfLivesPrompt, setOutOfLivesPrompt] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [questionElapsed, setQuestionElapsed] = useState<number>(0);

  // Reto recibido por enlace (#c=...)
  const [incomingChallenge, setIncomingChallenge] = useState<ChallengePayload | null>(() => {
    if (typeof window === 'undefined') {
      return null;
    }
    return decodeChallengeFromHash(window.location.hash);
  });
  const [activeChallenge, setActiveChallenge] = useState<ChallengePayload | null>(null);
  const [invalidHashWarning, setInvalidHashWarning] = useState<boolean>(() => {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.location.hash.includes('c=') && !decodeChallengeFromHash(window.location.hash);
  });

  // Auxiliares de UI
  const [copiedId, setCopiedId] = useState<'none' | 'summary' | 'draft' | 'local'>('none');
  const [reviewOnlyMistakes, setReviewOnlyMistakes] = useState<boolean>(false);
  const [draftNote, setDraftNote] = useState<string>('');
  const [noteSavedId, setNoteSavedId] = useState<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  // Asegurar canonical y og:url invariables hacia https://policianacionaltest.bastelar.com/
  useEffect(() => {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical && canonical.href !== CANONICAL_HOME_URL) {
      canonical.href = CANONICAL_HOME_URL;
    }
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl && ogUrl.content !== CANONICAL_HOME_URL) {
      ogUrl.content = CANONICAL_HOME_URL;
    }
  }, []);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Escuchar cambios en #c=...
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (!hash.includes('c=')) {
        return;
      }
      const decoded = decodeChallengeFromHash(hash);
      if (decoded) {
        setIncomingChallenge(decoded);
        setInvalidHashWarning(false);
        setPhase('setup');
      } else {
        setInvalidHashWarning(true);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Cronómetros en vivo durante la sesión
  useEffect(() => {
    if (phase !== 'playing' || outOfLivesPrompt) {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (selectedOption === null) {
        setQuestionElapsed((prev) => prev + 1);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, outOfLivesPrompt, selectedOption]);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  const currentQuestion = sessionQuestions[currentIndex] ?? null;

  useEffect(() => {
    if (currentQuestion) {
      setDraftNote(progress.notes[currentQuestion.id] ?? '');
      setNoteSavedId(null);
    }
  }, [currentQuestion, progress.notes]);

  const rankInfo = useMemo(() => getRankForXp(progress.totalXp), [progress.totalXp]);

  const blockQuestionCounts = useMemo(() => {
    const counts: Record<string, number> = {all: QUESTIONS.length};
    for (const b of BLOCKS) {
      counts[b.id] = QUESTIONS.filter((q) => q.block === b.id).length;
    }
    return counts;
  }, []);

  // Reto directo instantáneo listo para compartir antes o sin jugar
  const instantChallengeQuestions = useMemo(() => {
    const targetBlock = selectedBlock === 'mistakes' ? 'all' : selectedBlock;
    return selectSessionQuestions(targetBlock, difficulty, sessionLength, progress.mistakeIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBlock, difficulty, sessionLength, draftChallengeSeed]);

  const instantChallengePayload: ChallengePayload = useMemo(
    () => ({
      v: 1,
      m: 'open',
      n: progress.playerName || 'Opositor',
      b: selectedBlock === 'mistakes' ? 'all' : selectedBlock,
      d: difficulty,
      q: instantChallengeQuestions.map((q) => q.id),
      s: 0,
      t: 1,
      x: 0,
      k: 0,
      l: heartsEnabled,
      g: 1,
    }),
    [difficulty, heartsEnabled, instantChallengeQuestions, progress.playerName, selectedBlock],
  );

  const instantChallengeCanonicalUrl = useMemo(
    () => buildCanonicalChallengeUrl(instantChallengePayload),
    [instantChallengePayload],
  );

  const instantChallengeWhatsAppUrl = useMemo(
    () => buildWhatsAppChallengeUrl(instantChallengePayload, false),
    [instantChallengePayload],
  );

  const beginSession = useCallback(
    (
      questions: QuestionItem[],
      block: BlockSelection,
      challenge: ChallengePayload | null,
      useHearts: boolean,
    ) => {
      if (questions.length === 0) {
        return;
      }
      if (autoAdvanceTimerRef.current) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
      setSessionQuestions(questions);
      setSelectedBlock(block);
      setActiveChallenge(challenge);
      setHeartsEnabled(useHearts);
      setCurrentIndex(0);
      setAnswers([]);
      setSelectedOption(null);
      setEliminatedOptions([]);
      setLifelinesLeft(1);
      setCurrentStreak(0);
      setBestSessionStreak(0);
      setSessionXp(0);
      setLastFeedbackPop(null);
      setHeartsLeft(MAX_HEARTS);
      setOutOfLivesPrompt(false);
      setElapsedSeconds(0);
      setQuestionElapsed(0);
      setReviewOnlyMistakes(false);
      setCopiedId('none');
      setPhase('playing');
    },
    [],
  );

  const handleStartNormalSession = useCallback(
    (overrideBlock?: BlockSelection) => {
      const targetBlock = overrideBlock ?? selectedBlock;
      const picked = selectSessionQuestions(
        targetBlock,
        difficulty,
        sessionLength,
        progress.mistakeIds,
      );
      if (picked.length === 0) {
        return;
      }
      beginSession(picked, targetBlock, null, heartsEnabled);
    },
    [beginSession, difficulty, heartsEnabled, progress.mistakeIds, selectedBlock, sessionLength],
  );

  const handleAcceptChallenge = useCallback(
    (challenge: ChallengePayload) => {
      const resolved = resolveQuestionsByIds(challenge.q);
      if (resolved.length === 0) {
        setInvalidHashWarning(true);
        return;
      }
      beginSession(resolved, challenge.b, challenge, challenge.l);
    },
    [beginSession],
  );

  const finalizeSession = useCallback(
    (finalAnswers: AnswerRecord[], finalXp: number, finalBestStreak: number, finalSeconds: number) => {
      if (autoAdvanceTimerRef.current) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
      const correctCount = finalAnswers.filter((a) => a.isCorrect).length;
      const total = sessionQuestions.length;
      const record: SessionRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        block: selectedBlock,
        correct: correctCount,
        total,
        seconds: Math.max(1, finalSeconds),
        xpEarned: finalXp,
        bestStreak: finalBestStreak,
        mode: activeChallenge ? 'challenge' : 'solo',
        challengerName: activeChallenge?.n,
      };

      setProgress((prev) => {
        const {dailyStreak, lastPracticeDate} = computeNextDailyStreak(prev);
        return {
          ...prev,
          totalXp: prev.totalXp + finalXp,
          dailyStreak,
          lastPracticeDate,
          bestAnswerStreak: Math.max(prev.bestAnswerStreak, finalBestStreak),
          sessionsCompleted: prev.sessionsCompleted + 1,
          history: [record, ...prev.history].slice(0, 30),
        };
      });

      if (soundEnabled && (correctCount / Math.max(1, total) >= 0.5 || Boolean(activeChallenge))) {
        soundFx.playVictory();
      }
      setPhase('summary');
    },
    [activeChallenge, selectedBlock, sessionQuestions.length, soundEnabled],
  );

  const handleNextQuestion = useCallback(
    (overrideAnswers?: AnswerRecord[], overrideXp?: number, overrideBestStreak?: number) => {
      if (!currentQuestion) {
        return;
      }
      if (autoAdvanceTimerRef.current) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
      const activeAnswers = overrideAnswers ?? answers;
      const activeXp = overrideXp ?? sessionXp;
      const activeBestStreak = overrideBestStreak ?? bestSessionStreak;

      if (currentIndex + 1 >= sessionQuestions.length) {
        finalizeSession(activeAnswers, activeXp, activeBestStreak, elapsedSeconds);
        return;
      }
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setEliminatedOptions([]);
      setLastFeedbackPop(null);
      setQuestionElapsed(0);
    },
    [
      answers,
      bestSessionStreak,
      currentIndex,
      currentQuestion,
      elapsedSeconds,
      finalizeSession,
      sessionQuestions.length,
      sessionXp,
    ],
  );

  const handleUseLifeline5050 = () => {
    if (!currentQuestion || selectedOption !== null || lifelinesLeft <= 0 || eliminatedOptions.length > 0) {
      return;
    }
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQuestion.correctIndex);
    // Elegir 2 incorrectas al azar
    for (let i = wrongIndices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wrongIndices[i], wrongIndices[j]] = [wrongIndices[j], wrongIndices[i]];
    }
    setEliminatedOptions(wrongIndices.slice(0, 2));
    setLifelinesLeft((prev) => Math.max(0, prev - 1));
    if (soundEnabled) {
      soundFx.playLifeline();
    }
  };

  const handleAnswerOption = useCallback(
    (optionIndex: number) => {
      if (
        phase !== 'playing' ||
        !currentQuestion ||
        selectedOption !== null ||
        outOfLivesPrompt ||
        eliminatedOptions.includes(optionIndex)
      ) {
        return;
      }

      const isCorrect = optionIndex === currentQuestion.correctIndex;
      const nextStreak = isCorrect ? currentStreak + 1 : 0;
      const nextBestStreak = Math.max(bestSessionStreak, nextStreak);
      const speedBonus = isCorrect && questionElapsed <= SPEED_BONUS_SECONDS;
      const comboBonus = isCorrect
        ? nextStreak >= 5
          ? 15
          : nextStreak >= 3
            ? 10
            : nextStreak === 2
              ? 5
              : 0
        : 0;
      const xpGained = isCorrect ? 15 + comboBonus + (speedBonus ? 5 : 0) : 0;
      const nextXp = sessionXp + xpGained;
      const earnedLifeline = isCorrect && nextStreak === 4;

      if (earnedLifeline) {
        setLifelinesLeft((prev) => prev + 1);
      }

      if (soundEnabled) {
        if (isCorrect) {
          soundFx.playCorrect(nextStreak);
        } else {
          soundFx.playWrong();
        }
      }

      const record: AnswerRecord = {
        questionId: currentQuestion.id,
        selectedIndex: optionIndex,
        isCorrect,
        elapsedAtAnswer: elapsedSeconds,
        xpGained,
        speedBonus,
      };

      const updatedAnswers = [...answers, record];
      setSelectedOption(optionIndex);
      setAnswers(updatedAnswers);
      setCurrentStreak(nextStreak);
      setBestSessionStreak(nextBestStreak);
      setSessionXp(nextXp);
      setLastFeedbackPop({
        isCorrect,
        xpGained,
        speedBonus,
        comboBonus,
        earnedLifeline,
      });

      setProgress((prev) => {
        const mistakeSet = new Set(prev.mistakeIds);
        if (isCorrect) {
          mistakeSet.delete(currentQuestion.id);
        } else {
          mistakeSet.add(currentQuestion.id);
        }
        return {
          ...prev,
          totalAnswered: prev.totalAnswered + 1,
          totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
          mistakeIds: Array.from(mistakeSet),
        };
      });

      let triggeredOutOfLives = false;
      if (!isCorrect && heartsEnabled) {
        const nextHearts = Math.max(0, heartsLeft - 1);
        setHeartsLeft(nextHearts);
        if (nextHearts === 0) {
          setOutOfLivesPrompt(true);
          triggeredOutOfLives = true;
        }
      }

      if (autoAdvance && !triggeredOutOfLives) {
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          handleNextQuestion(updatedAnswers, nextXp, nextBestStreak);
        }, 1600);
      }
    },
    [
      answers,
      autoAdvance,
      bestSessionStreak,
      currentQuestion,
      currentStreak,
      elapsedSeconds,
      eliminatedOptions,
      handleNextQuestion,
      heartsEnabled,
      heartsLeft,
      outOfLivesPrompt,
      phase,
      questionElapsed,
      selectedOption,
      sessionXp,
      soundEnabled,
    ],
  );

  // Atajos de teclado 1-4 / A-D y Enter durante el test
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'playing') {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) {
        return;
      }
      if (outOfLivesPrompt) {
        return;
      }

      if (selectedOption === null) {
        const keyMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        const idx = keyMap[e.key.toLowerCase()];
        if (idx !== undefined) {
          e.preventDefault();
          handleAnswerOption(idx);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleNextQuestion();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAnswerOption, handleNextQuestion, outOfLivesPrompt, phase, selectedOption]);

  const handleSaveNote = (questionId: number, noteText: string) => {
    const trimmed = noteText.trim().slice(0, 400);
    setProgress((prev) => {
      const nextNotes = {...prev.notes};
      if (trimmed) {
        nextNotes[questionId] = trimmed;
      } else {
        delete nextNotes[questionId];
      }
      return {...prev, notes: nextNotes};
    });
    setNoteSavedId(questionId);
  };

  const summaryCorrectCount = useMemo(
    () => answers.filter((a) => a.isCorrect).length,
    [answers],
  );

  const shareChallengePayload: ChallengePayload | null = useMemo(() => {
    if (sessionQuestions.length === 0) {
      return null;
    }
    return {
      v: 1,
      m: 'beat',
      n: progress.playerName || 'Opositor',
      b: selectedBlock,
      d: difficulty,
      q: sessionQuestions.map((q) => q.id),
      s: summaryCorrectCount,
      t: Math.max(1, elapsedSeconds),
      x: sessionXp,
      k: bestSessionStreak,
      l: heartsEnabled,
      g: activeChallenge ? (activeChallenge.m === 'open' ? 1 : activeChallenge.g + 1) : 1,
    };
  }, [
    activeChallenge,
    bestSessionStreak,
    difficulty,
    elapsedSeconds,
    heartsEnabled,
    progress.playerName,
    selectedBlock,
    sessionQuestions,
    sessionXp,
    summaryCorrectCount,
  ]);

  const canonicalShareUrl = useMemo(() => {
    if (!shareChallengePayload) {
      return CANONICAL_HOME_URL;
    }
    return buildCanonicalChallengeUrl(shareChallengePayload);
  }, [shareChallengePayload]);

  const whatsappShareUrl = useMemo(() => {
    if (!shareChallengePayload) {
      return 'https://wa.me/';
    }
    const isRematch = Boolean(activeChallenge && activeChallenge.m !== 'open');
    return buildWhatsAppChallengeUrl(shareChallengePayload, isRematch);
  }, [activeChallenge, shareChallengePayload]);

  const copyTextWithState = async (
    text: string,
    id: 'summary' | 'draft' | 'local',
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId('none'), 2400);
    } catch {
      setCopiedId('none');
    }
  };

  const handleOpenChallengeInTab = (payload: ChallengePayload) => {
    const token = encodeChallenge(payload);
    window.location.hash = `c=${token}`;
    setIncomingChallenge(payload);
    setPhase('setup');
  };

  const duelOutcome = useMemo(() => {
    if (!activeChallenge || activeChallenge.m === 'open') {
      return null;
    }
    return compareDuelResult(
      summaryCorrectCount,
      Math.max(1, elapsedSeconds),
      activeChallenge.s,
      activeChallenge.t,
    );
  }, [activeChallenge, elapsedSeconds, summaryCorrectCount]);

  const summaryAccuracy =
    sessionQuestions.length > 0
      ? Math.round((summaryCorrectCount / sessionQuestions.length) * 100)
      : 0;

  const isPreviewEnvironment =
    typeof window !== 'undefined' && window.location.origin !== CANONICAL_ORIGIN;

  const speedTimeLeft = Math.max(0, SPEED_BONUS_SECONDS - questionElapsed);
  const speedPercent = Math.round((speedTimeLeft / SPEED_BONUS_SECONDS) * 100);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Bar Contract: 1-line brand + 4 concise links + 1 primary CTA */}
      <header className="no-print sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
          <a
            href="#entrenar"
            onClick={() => setPhase('setup')}
            className="font-display text-lg font-extrabold tracking-tight text-[#1E40AF] whitespace-nowrap shrink-0"
          >
            PoliciaNacionalTest
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#entrenar"
              onClick={() => {
                setSetupTab('train');
                setPhase('setup');
              }}
              className="hover:text-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
            >
              Entrenar
            </a>
            <button
              type="button"
              onClick={() => {
                if (progress.mistakeIds.length > 0) {
                  handleStartNormalSession('mistakes');
                } else {
                  setSetupTab('train');
                  setSelectedBlock('mistakes');
                  setPhase('setup');
                }
              }}
              className="hover:text-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
            >
              Repasar fallos
            </button>
            <a
              href="#como-funciona"
              className="hover:text-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
            >
              Cómo funciona
            </a>
            <a
              href="#preguntas-frecuentes"
              className="hover:text-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
            >
              Preguntas frecuentes
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSetupTab('challenge');
                setPhase('setup');
                document.getElementById('entrenar')?.scrollIntoView({behavior: 'smooth'});
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              Retar por enlace
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 md:py-8">
        {/* Cabecera principal SEO */}
        <section id="entrenar" className="no-print space-y-5">
          <div className="max-w-3xl">
            <h1
              className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
              style={{textWrap: 'balance'}}
            >
              Juego de test Policía Nacional (España) y retos por enlace
            </h1>
            <p className="mt-2 text-base leading-relaxed text-slate-600">
              Un juego ágil de preguntas tipo test para preparar la Policía Nacional: juega partidas
              cortas con bonus de velocidad, combos de XP y comodín 50/50, repasa tus fallos y reta a
              tus amigos por enlace o WhatsApp sin registro.
            </p>
          </div>

          {invalidHashWarning && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <span>
                El enlace de reto (#c=...) recibido está incompleto o dañado. Puedes crear un enlace
                nuevo en la pestaña «Enviar reto por enlace».
              </span>
              <button
                type="button"
                onClick={() => {
                  setInvalidHashWarning(false);
                  window.history.replaceState(null, '', window.location.pathname);
                }}
                className="text-xs font-semibold underline"
              >
                Cerrar aviso
              </button>
            </div>
          )}

          {/* Banner de Reto recibido (#c=...) */}
          {incomingChallenge && phase === 'setup' && (
            <div className="animate-pop-in rounded-xl border border-[#D97706] bg-amber-50/80 p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#D97706]">
                    <Swords className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {incomingChallenge.m === 'open'
                        ? `Reto abierto de ${incomingChallenge.n} · ${getBlockLabel(incomingChallenge.b)}`
                        : `Duelo recibido de ${incomingChallenge.n} · Ronda #${incomingChallenge.g} · ${getBlockLabel(incomingChallenge.b)}`}
                    </span>
                  </div>

                  {incomingChallenge.m === 'open' ? (
                    <>
                      <h2 className="text-lg font-bold text-slate-900">
                        {incomingChallenge.n} te reta a este test de{' '}
                        <span className="tabular-nums text-[#1E40AF]">
                          {incomingChallenge.q.length} preguntas
                        </span>
                      </h2>
                      <p className="text-sm text-slate-700">
                        Completa exactamente estas preguntas y envíale tu marca de aciertos y segundos
                        por WhatsApp para iniciar el pique.
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="text-lg font-bold text-slate-900">
                        Marca a batir de {incomingChallenge.n}:{' '}
                        <span className="tabular-nums text-[#1E40AF]">
                          {incomingChallenge.s}/{incomingChallenge.q.length} aciertos
                        </span>{' '}
                        en <span className="tabular-nums">{incomingChallenge.t} s</span>
                      </h2>
                      <p className="text-sm text-slate-700 tabular-nums">
                        Sumó +{incomingChallenge.x} XP y racha de {incomingChallenge.k}. Jugarás
                        exactamente las mismas {incomingChallenge.q.length} preguntas para comparar
                        aciertos y segundos.
                      </p>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAcceptChallenge(incomingChallenge)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-amber-700"
                  >
                    <Swords className="h-4 w-4" aria-hidden="true" />
                    Aceptar reto ahora
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIncomingChallenge(null);
                      window.history.replaceState(null, '', window.location.pathname);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                  >
                    Ignorar reto
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* FASE 1: CONFIGURACIÓN DE SESIÓN O CREACIÓN INMEDIATA DE RETO */}
          {phase === 'setup' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              <div className="space-y-6 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-8">
                {/* Selector de modo principal: Entrenar vs Retar por enlace */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="inline-flex rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setSetupTab('train')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        setupTab === 'train'
                          ? 'bg-white text-[#1E40AF] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Entrenar ahora
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupTab('challenge')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        setupTab === 'challenge'
                          ? 'bg-white text-[#D97706] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Enviar reto por enlace
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor="player-alias" className="text-xs font-medium text-slate-600">
                      Tu alias:
                    </label>
                    <input
                      id="player-alias"
                      type="text"
                      maxLength={24}
                      value={progress.playerName}
                      onChange={(e) =>
                        setProgress((prev) => ({...prev, playerName: e.target.value}))
                      }
                      placeholder="Opositor"
                      className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#1E40AF] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Selector de bloque */}
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {setupTab === 'challenge'
                      ? '1. Elige el bloque del reto que quieres enviar'
                      : '1. Elige bloque o repaso de fallos'}
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBlock('all')}
                      className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                        selectedBlock === 'all'
                          ? 'border-[#1E40AF] bg-blue-50/60 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-bold">Todos los bloques</span>
                        <span className="tabular-nums text-xs text-slate-500">
                          {blockQuestionCounts.all} preg.
                        </span>
                      </div>
                      <span className="mt-1 text-xs text-slate-600">
                        Simulacro mezclado de todo el temario y psicotécnicos.
                      </span>
                    </button>

                    {setupTab === 'train' && (
                      <button
                        type="button"
                        onClick={() => setSelectedBlock('mistakes')}
                        className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                          selectedBlock === 'mistakes'
                            ? 'border-[#D97706] bg-amber-50/70 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#D97706]">Repasar fallos</span>
                          <span className="tabular-nums text-xs font-semibold text-[#D97706]">
                            {progress.mistakeIds.length} pend.
                          </span>
                        </div>
                        <span className="mt-1 text-xs text-slate-600">
                          Entrena tus preguntas falladas; al acertarlas se resuelven.
                        </span>
                      </button>
                    )}

                    {BLOCKS.map((block) => (
                      <button
                        key={block.id}
                        type="button"
                        onClick={() => setSelectedBlock(block.id)}
                        className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                          selectedBlock === block.id
                            ? 'border-[#1E40AF] bg-blue-50/60 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-sm font-bold">{block.label}</span>
                          <span className="tabular-nums text-xs text-slate-500">
                            {blockQuestionCounts[block.id]} preg.
                          </span>
                        </div>
                        <span className="mt-1 text-xs text-slate-600">{block.description}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Controles de longitud, dificultad y vidas */}
                <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-5 sm:grid-cols-3">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700">
                      2. Preguntas por ronda
                    </span>
                    <div className="mt-2 inline-flex rounded-lg bg-slate-100 p-1">
                      {SESSION_LENGTH_OPTIONS.map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() => setSessionLength(len)}
                          className={`rounded-md px-3 py-1.5 tabular-nums text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            sessionLength === len
                              ? 'bg-white text-[#1E40AF] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {len} preg.
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700">
                      3. Dificultad
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
                      {(['mixto', 'basico', 'oficial', 'avanzado'] as DifficultyFilter[]).map(
                        (diff) => (
                          <button
                            key={diff}
                            type="button"
                            onClick={() => setDifficulty(diff)}
                            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              difficulty === diff
                                ? 'bg-white text-[#1E40AF] shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {DIFFICULTY_LABELS[diff]}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700">
                      4. Sistema de vidas
                    </span>
                    <div className="mt-2 inline-flex rounded-lg bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setHeartsEnabled(true)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          heartsEnabled
                            ? 'bg-white text-[#1E40AF] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        3 corazones
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeartsEnabled(false)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          !heartsEnabled
                            ? 'bg-white text-[#059669] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Práctica libre
                      </button>
                    </div>
                  </div>
                </div>

                {/* ACCIÓN SEGÚN PESTAÑA */}
                {setupTab === 'train' ? (
                  <div className="space-y-3 border-t border-slate-100 pt-5">
                    {selectedBlock === 'mistakes' && progress.mistakeIds.length === 0 && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-[#059669]">
                        No tienes fallos pendientes ahora mismo. Selecciona otro bloque para
                        comenzar.
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSetupTab('challenge')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706] hover:underline"
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ¿Prefieres generar un enlace de reto directo sin jugar primero?
                      </button>

                      <button
                        type="button"
                        disabled={selectedBlock === 'mistakes' && progress.mistakeIds.length === 0}
                        onClick={() => handleStartNormalSession()}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Play className="h-4 w-4" aria-hidden="true" />
                        Comenzar test (
                        {selectedBlock === 'mistakes'
                          ? Math.min(sessionLength, progress.mistakeIds.length)
                          : sessionLength}{' '}
                        preg.)
                      </button>
                    </div>
                  </div>
                ) : (
                  /* CREADOR INSTANTÁNEO DE RETO POR ENLACE */
                  <div className="animate-pop-in space-y-4 rounded-xl border border-amber-200 bg-amber-50/60 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Enlace de reto listo para enviar ({instantChallengeQuestions.length}{' '}
                          preguntas · {getBlockLabel(instantChallengePayload.b)})
                        </h3>
                        <p className="text-xs text-slate-600">
                          Quien abra este enlace jugará exactamente las mismas preguntas en su
                          navegador y podrá devolverte su marca.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDraftChallengeSeed((s) => s + 1)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                        Mezclar preguntas
                      </button>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-700">
                      {instantChallengeCanonicalUrl}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        href={instantChallengeWhatsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        Enviar por WhatsApp
                      </a>

                      <button
                        type="button"
                        onClick={() => copyTextWithState(instantChallengeCanonicalUrl, 'draft')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E3A8A]"
                      >
                        {copiedId === 'draft' ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ¡Enlace copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copiar enlace
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          beginSession(
                            instantChallengeQuestions,
                            instantChallengePayload.b,
                            null,
                            heartsEnabled,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 hover:bg-slate-50"
                      >
                        <Play className="h-3.5 w-3.5 text-[#1E40AF]" aria-hidden="true" />
                        Jugar yo primero y fijar marca
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenChallengeInTab(instantChallengePayload)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                      >
                        Probar reto aquí
                      </button>

                      {isPreviewEnvironment && (
                        <button
                          type="button"
                          onClick={() => {
                            const token = encodeChallenge(instantChallengePayload);
                            void copyTextWithState(
                              `${window.location.origin}/#c=${token}`,
                              'local',
                            );
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0 hover:bg-slate-50"
                        >
                          {copiedId === 'local'
                            ? 'Enlace preview copiado'
                            : 'Copiar enlace de esta vista previa'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Panel lateral de rango, mecánicas divertidas y métricas */}
              <aside className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-500">Rango actual</span>
                    <h2 className="text-lg font-bold text-slate-900">{rankInfo.title}</h2>
                  </div>
                  <Award className="h-6 w-6 text-[#1E40AF]" aria-hidden="true" />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs tabular-nums text-slate-600">
                    <span className="font-semibold text-[#059669]">{progress.totalXp} XP</span>
                    <span>
                      {rankInfo.nextXp !== null
                        ? `Siguiente nivel: ${rankInfo.nextXp} XP`
                        : 'Rango máximo'}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#1E40AF] transition-all duration-300"
                      style={{width: `${rankInfo.progressPercent}%`}}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 tabular-nums">
                  <div>
                    <span className="block text-xs text-slate-500">Racha diaria</span>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-base font-bold text-slate-900">
                      <Flame className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                      {progress.dailyStreak} días
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Mejor racha test</span>
                    <span className="mt-0.5 block text-base font-bold text-[#059669]">
                      {progress.bestAnswerStreak} seguidas
                    </span>
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Bonus por velocidad</span>
                    <span className="font-semibold text-[#059669]">+5 XP (&le; 10 s)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Combo de racha</span>
                    <span className="font-semibold text-[#1E40AF]">Hasta +15 XP</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Comodín 50/50</span>
                    <span className="font-semibold text-[#D97706]">1 inicial (+1 en ×4)</span>
                  </div>
                </div>
              </aside>
            </div>
          )}

          {/* FASE 2: SESIÓN ACTIVA DE TEST DINÁMICA */}
          {phase === 'playing' && currentQuestion && (
            <div className="space-y-4">
              {/* Cabecera en vivo + controles rápidos */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
                  <span className="text-slate-900">
                    Pregunta {currentIndex + 1} / {sessionQuestions.length}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <Clock className="h-3.5 w-3.5 text-[#1E40AF]" aria-hidden="true" />
                    {formatSeconds(elapsedSeconds)}
                  </span>
                  <span className="text-[#059669]">+{sessionXp} XP</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      currentStreak >= 3 ? 'text-[#D97706]' : 'text-[#1E40AF]'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                    Racha ×{currentStreak}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={
                      selectedOption !== null || lifelinesLeft <= 0 || eliminatedOptions.length > 0
                    }
                    onClick={handleUseLifeline5050}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-[#D97706] transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Comodín 50/50 ({lifelinesLeft})
                  </button>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={autoAdvance}
                      onChange={(e) => setAutoAdvance(e.target.checked)}
                      className="rounded border-slate-300 text-[#1E40AF] focus:ring-[#1E40AF]"
                    />
                    Avance rápido
                  </label>

                  <button
                    type="button"
                    onClick={() => setSoundEnabled((prev) => !prev)}
                    aria-label={soundEnabled ? 'Silenciar efectos' : 'Activar efectos de sonido'}
                    className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  >
                    {soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>

                  {heartsEnabled ? (
                    <div
                      className="flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-700"
                      aria-label={`${heartsLeft} de ${MAX_HEARTS} corazones restantes`}
                    >
                      {Array.from({length: MAX_HEARTS}).map((_, idx) => (
                        <Heart
                          key={idx}
                          className={`h-4 w-4 transition-transform duration-150 ${
                            idx < heartsLeft
                              ? 'fill-red-500 text-red-500'
                              : 'scale-90 text-slate-300'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                      <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                      Libre
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setPhase('setup')}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  >
                    Salir
                  </button>
                </div>
              </div>

              {/* Esquema SVG estático reactivo */}
              <JuegoRutaSvg
                total={sessionQuestions.length}
                currentIndex={currentIndex}
                answers={answers}
                streak={currentStreak}
                xpEarned={sessionXp}
                rankTitle={rankInfo.title}
                rankProgressPercent={rankInfo.progressPercent}
                challenge={activeChallenge}
              />

              {/* Aviso si se agotaron los 3 corazones */}
              {outOfLivesPrompt && (
                <div
                  role="alert"
                  className="animate-gentle-shake rounded-xl border border-amber-300 bg-amber-50 p-5"
                >
                  <h2 className="text-base font-bold text-slate-900">
                    Has agotado los 3 corazones en esta ronda
                  </h2>
                  <p className="mt-1 text-sm text-slate-700">
                    Las preguntas falladas ya están guardadas en Repaso de fallos. Puedes activar
                    Práctica libre para terminar la tanda o ir al resumen y retar.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setHeartsEnabled(false);
                        setOutOfLivesPrompt(false);
                      }}
                      className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Continuar en Práctica libre
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        finalizeSession(answers, sessionXp, bestSessionStreak, elapsedSeconds)
                      }
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Ver resumen y enviar reto
                    </button>
                  </div>
                </div>
              )}

              {/* Tarjeta principal de pregunta con barra de bonus de rapidez */}
              <article
                key={currentQuestion.id}
                className={`animate-pop-in rounded-xl border border-[#E2E8F0] bg-white p-6 ${
                  lastFeedbackPop && !lastFeedbackPop.isCorrect ? 'animate-gentle-shake' : ''
                }`}
              >
                {/* Barra de Bonus Rapidez */}
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span className="font-semibold text-[#1E40AF]">
                      {BLOCK_MAP[currentQuestion.block].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{currentQuestion.reference}</span>
                    <span aria-hidden="true">·</span>
                    <span>{DIFFICULTY_LABELS[currentQuestion.difficulty]}</span>
                  </div>

                  {selectedOption === null ? (
                    <div className="flex items-center gap-2 tabular-nums">
                      <Zap
                        className={`h-3.5 w-3.5 ${
                          speedTimeLeft > 0 ? 'text-[#D97706]' : 'text-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            speedTimeLeft > 3 ? 'bg-[#D97706]' : 'bg-slate-400'
                          }`}
                          style={{width: `${speedPercent}%`}}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600">
                        {speedTimeLeft > 0 ? `Bonus +5 XP (${speedTimeLeft}s)` : 'Sin bonus'}
                      </span>
                    </div>
                  ) : (
                    lastFeedbackPop && (
                      <div
                        className={`animate-xp-pop text-xs font-bold tabular-nums ${
                          lastFeedbackPop.isCorrect ? 'text-[#059669]' : 'text-red-600'
                        }`}
                      >
                        {lastFeedbackPop.isCorrect
                          ? `+${lastFeedbackPop.xpGained} XP${
                              lastFeedbackPop.speedBonus ? ' · Rapidez' : ''
                            }${lastFeedbackPop.earnedLifeline ? ' · +1 Comodín' : ''}`
                          : 'Racha reiniciada'}
                      </div>
                    )
                  )}
                </div>

                <h2 className="text-lg font-bold leading-snug text-slate-900 sm:text-xl">
                  {currentQuestion.question}
                </h2>

                <div className="mt-5 space-y-2.5">
                  {currentQuestion.options.map((optionText, idx) => {
                    const isAnswered = selectedOption !== null;
                    const isChosen = selectedOption === idx;
                    const isCorrectOption = idx === currentQuestion.correctIndex;
                    const isEliminated = eliminatedOptions.includes(idx);

                    let cardStyle =
                      'border-slate-200 bg-white text-slate-800 hover:border-[#1E40AF] hover:bg-blue-50/30 active:scale-[0.995]';
                    if (isEliminated) {
                      cardStyle =
                        'border-slate-100 bg-slate-50 text-slate-300 line-through cursor-not-allowed';
                    } else if (isAnswered) {
                      if (isCorrectOption) {
                        cardStyle = 'border-[#059669] bg-emerald-50/80 text-slate-900';
                      } else if (isChosen && !isCorrectOption) {
                        cardStyle = 'border-red-500 bg-red-50/80 text-slate-900';
                      } else {
                        cardStyle = 'border-slate-200 bg-slate-50/50 text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered || outOfLivesPrompt || isEliminated}
                        onClick={() => handleAnswerOption(idx)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3.5 text-left text-sm transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${cardStyle}`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white font-mono text-xs font-semibold text-slate-700">
                            {OPTION_LETTERS[idx]}
                          </span>
                          <span className="leading-relaxed">{optionText}</span>
                        </div>

                        {isAnswered && isCorrectOption && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#059669]">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Correcta
                          </span>
                        )}
                        {isAnswered && isChosen && !isCorrectOption && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-red-600">
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            Incorrecta
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explicación inmediata y nota personal */}
                {selectedOption !== null && !outOfLivesPrompt && (
                  <div className="animate-pop-in mt-6 space-y-4 border-t border-slate-200 pt-5">
                    <div
                      className={`rounded-lg border p-4 ${
                        selectedOption === currentQuestion.correctIndex
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : 'border-red-200 bg-red-50/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold ${
                            selectedOption === currentQuestion.correctIndex
                              ? 'text-[#059669]'
                              : 'text-red-700'
                          }`}
                        >
                          {selectedOption === currentQuestion.correctIndex
                            ? `¡Correcta! +${lastFeedbackPop?.xpGained ?? 15} XP${
                                lastFeedbackPop?.comboBonus
                                  ? ` (incluye +${lastFeedbackPop.comboBonus} XP combo)`
                                  : ''
                              }`
                            : 'Incorrecta — guardada en Repaso de fallos'}
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {currentQuestion.reference}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                        {currentQuestion.explanation}
                      </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div className="flex-1">
                        <label
                          htmlFor={`note-${currentQuestion.id}`}
                          className="block text-xs font-medium text-slate-600"
                        >
                          Apunte personal (se guarda en local)
                        </label>
                        <div className="mt-1 flex gap-2">
                          <input
                            id={`note-${currentQuestion.id}`}
                            type="text"
                            maxLength={400}
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="Ej. Recordar plazo máximo 6 h..."
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#1E40AF] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveNote(currentQuestion.id, draftNote)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                          >
                            {noteSavedId === currentQuestion.id ? 'Guardado' : 'Guardar nota'}
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleNextQuestion()}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E40AF] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E3A8A]"
                      >
                        {currentIndex + 1 >= sessionQuestions.length
                          ? 'Ver resultados y retar'
                          : autoAdvance
                            ? 'Siguiente ahora'
                            : 'Siguiente pregunta'}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            </div>
          )}

          {/* FASE 3: RESUMEN, DUELO Y RETO WHATSAPP (#c=...) */}
          {phase === 'summary' && (
            <div className="animate-pop-in space-y-6">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-xs font-semibold text-[#1E40AF]">
                      Sesión completada · {getBlockLabel(selectedBlock)}
                    </span>
                    <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                      {duelOutcome === 'win'
                        ? `¡Victoria sobre ${activeChallenge?.n}!`
                        : summaryAccuracy >= 75
                          ? '¡Ronda sobresaliente, marca lista para retar!'
                          : summaryAccuracy >= 50
                            ? 'Buen ritmo, consolida los fallos en repaso'
                            : 'Ronda completada: tus fallos ya están listos para repasar'}
                    </h2>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      Imprimir
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartNormalSession(selectedBlock)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#1E3A8A]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Otra ronda
                    </button>
                  </div>
                </div>

                {/* Bloque protagonista de Reto / Revancha por WhatsApp y enlace (#c=...) */}
                {shareChallengePayload && (
                  <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-slate-900">
                          {activeChallenge && activeChallenge.m !== 'open'
                            ? 'Enviar revancha por WhatsApp o enlace directo'
                            : 'Enviar este reto por WhatsApp o copiar enlace'}
                        </h3>
                        <p className="text-xs leading-relaxed text-slate-700">
                          Tu marca (
                          <strong className="tabular-nums">
                            {summaryCorrectCount}/{sessionQuestions.length} aciertos en{' '}
                            {elapsedSeconds} s
                          </strong>
                          ) viaja codificada en el enlace <code className="font-mono">#c=...</code>{' '}
                          con exactamente estas preguntas.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <a
                          href={whatsappShareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          {activeChallenge && activeChallenge.m !== 'open'
                            ? 'Enviar revancha por WhatsApp'
                            : 'Retar por WhatsApp'}
                        </a>

                        <button
                          type="button"
                          onClick={() => copyTextWithState(canonicalShareUrl, 'summary')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E3A8A]"
                        >
                          {copiedId === 'summary' ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              ¡Enlace copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copiar enlace
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenChallengeInTab(shareChallengePayload)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                        >
                          Probar como retado
                        </button>

                        {isPreviewEnvironment && (
                          <button
                            type="button"
                            onClick={() => {
                              const token = encodeChallenge(shareChallengePayload);
                              void copyTextWithState(
                                `${window.location.origin}/#c=${token}`,
                                'local',
                              );
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0 hover:bg-slate-50"
                          >
                            {copiedId === 'local'
                              ? 'Enlace preview copiado'
                              : 'Copiar enlace preview'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 overflow-x-auto rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-600">
                      {canonicalShareUrl}
                    </div>
                  </div>
                )}

                {/* Métricas de la ronda */}
                <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 tabular-nums">
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <span className="block text-xs text-slate-500">Aciertos</span>
                    <span className="mt-1 block text-2xl font-extrabold text-slate-900">
                      {summaryCorrectCount}/{sessionQuestions.length}
                    </span>
                    <span className="text-xs text-slate-500">{summaryAccuracy} % precisión</span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <span className="block text-xs text-slate-500">Tiempo total</span>
                    <span className="mt-1 block text-2xl font-extrabold text-slate-900">
                      {formatSeconds(elapsedSeconds)}
                    </span>
                    <span className="text-xs text-slate-500">Desempate por rapidez</span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <span className="block text-xs text-slate-500">XP ganada</span>
                    <span className="mt-1 block text-2xl font-extrabold text-[#059669]">
                      +{sessionXp} XP
                    </span>
                    <span className="text-xs text-slate-500">Total: {progress.totalXp} XP</span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <span className="block text-xs text-slate-500">Mejor racha</span>
                    <span className="mt-1 block text-2xl font-extrabold text-[#1E40AF]">
                      ×{bestSessionStreak}
                    </span>
                    <span className="text-xs text-slate-500">
                      Racha diaria: {progress.dailyStreak} d
                    </span>
                  </div>
                </div>

                {/* Comparativa de Duelo cuando venía de un reto con marca */}
                {activeChallenge && activeChallenge.m !== 'open' && duelOutcome && (
                  <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/70 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <Swords className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                        <span>
                          Comparativa directa · Ronda #{activeChallenge.g} vs {activeChallenge.n}
                        </span>
                      </div>
                      <span
                        className={`text-sm font-bold ${
                          duelOutcome === 'win'
                            ? 'text-[#059669]'
                            : duelOutcome === 'loss'
                              ? 'text-red-700'
                              : 'text-[#D97706]'
                        }`}
                      >
                        {duelOutcome === 'win'
                          ? 'Has superado la marca del reto'
                          : duelOutcome === 'loss'
                            ? `${activeChallenge.n} conserva la mejor marca`
                            : 'Empate exacto en aciertos y segundos'}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 tabular-nums">
                      <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                        <span className="text-xs font-semibold text-[#1E40AF]">
                          Tu marca ({progress.playerName || 'Opositor'})
                        </span>
                        <div className="mt-1 text-lg font-bold text-slate-900">
                          {summaryCorrectCount}/{sessionQuestions.length} aciertos ·{' '}
                          {formatSeconds(elapsedSeconds)}
                        </div>
                        <div className="text-xs text-slate-500">
                          +{sessionXp} XP · Racha ×{bestSessionStreak}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                        <span className="text-xs font-semibold text-[#D97706]">
                          Marca de {activeChallenge.n}
                        </span>
                        <div className="mt-1 text-lg font-bold text-slate-900">
                          {activeChallenge.s}/{activeChallenge.q.length} aciertos ·{' '}
                          {formatSeconds(activeChallenge.t)}
                        </div>
                        <div className="text-xs text-slate-500">
                          +{activeChallenge.x} XP · Racha ×{activeChallenge.k}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Revisión detallada de la sesión */}
                <div className="mt-6 border-t border-slate-200 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-slate-900">
                      Revisión de preguntas y explicaciones
                    </h3>
                    <div className="inline-flex rounded-lg bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setReviewOnlyMistakes(false)}
                        className={`rounded-md px-3 py-1 text-xs font-semibold ${
                          !reviewOnlyMistakes
                            ? 'bg-white text-[#1E40AF] shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        Todas ({answers.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewOnlyMistakes(true)}
                        className={`rounded-md px-3 py-1 text-xs font-semibold ${
                          reviewOnlyMistakes
                            ? 'bg-white text-[#D97706] shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        Solo fallos ({answers.filter((a) => !a.isCorrect).length})
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    {answers
                      .filter((ans) => !reviewOnlyMistakes || !ans.isCorrect)
                      .map((ans) => {
                        const q = sessionQuestions.find((item) => item.id === ans.questionId);
                        if (!q) {
                          return null;
                        }
                        return (
                          <article
                            key={q.id}
                            className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="text-slate-500">
                                {BLOCK_MAP[q.block].shortLabel} · {q.reference}
                              </span>
                              <span
                                className={`font-semibold ${
                                  ans.isCorrect ? 'text-[#059669]' : 'text-red-600'
                                }`}
                              >
                                {ans.isCorrect ? 'Acertada' : 'Fallada'}
                              </span>
                            </div>
                            <h4 className="mt-1 text-sm font-bold text-slate-900">{q.question}</h4>
                            <p className="mt-2 text-xs font-semibold text-[#059669]">
                              Correcta: {q.options[q.correctIndex]}
                            </p>
                            {!ans.isCorrect && (
                              <p className="mt-0.5 text-xs text-red-700">
                                Tu respuesta: {q.options[ans.selectedIndex]}
                              </p>
                            )}
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              {q.explanation}
                            </p>
                            {progress.notes[q.id] && (
                              <p className="mt-1.5 text-xs italic text-slate-700">
                                Nota: {progress.notes[q.id]}
                              </p>
                            )}
                          </article>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Contenedor publicitario superior Media.net */}
        <MediaNetSlot slotId="medianet-policianacionaltest-top" size="leaderboard" />

        {/* Bloque contextual de afiliados Amazon España (tag=bastelar-21) */}
        <AffiliateStrip />

        {/* Progreso local, exportar/importar JSON e impresión */}
        <ProgressBackupPanel
          progress={progress}
          onImportProgress={(imported) => setProgress(imported)}
          onResetProgress={() => setProgress(DEFAULT_PROGRESS)}
          onStartMistakesReview={() => handleStartNormalSession('mistakes')}
          onPrintSummary={() => window.print()}
        />

        {/* Sección editorial SEO en español + FAQ interactivo */}
        <SeoEditorialSection />

        {/* Contenedor publicitario inferior Media.net */}
        <MediaNetSlot slotId="medianet-policianacionaltest-bottom" size="rectangle" />

        {/* Hoja limpia exclusiva para @media print */}
        <PrintSummarySheet
          sessionQuestions={sessionQuestions}
          answers={answers}
          block={selectedBlock}
          elapsedSeconds={elapsedSeconds}
          xpEarned={sessionXp}
          progress={progress}
        />
      </main>

      <footer className="no-print border-t border-[#E2E8F0] bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6">
          <span>
            PoliciaNacionalTest · Juego de test Policía Nacional España (policianacionaltest.bastelar.com)
          </span>
          <div className="flex items-center gap-4">
            <a href="#entrenar" className="hover:text-slate-800">
              Entrenar
            </a>
            <a href="#como-funciona" className="hover:text-slate-800">
              Guía de uso
            </a>
            <a href="#preguntas-frecuentes" className="hover:text-slate-800">
              Preguntas frecuentes
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
