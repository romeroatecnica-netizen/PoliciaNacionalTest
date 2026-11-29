import React from 'react';
import {BLOCK_MAP} from '../data/questions';
import {getBlockLabel} from '../utils/challengeCodec';
import {formatSeconds, resolveQuestionsByIds} from '../utils/storage';
import type {AnswerRecord, BlockSelection, QuestionItem, UserProgress} from '../types/quiz';

interface PrintSummarySheetProps {
  sessionQuestions: QuestionItem[];
  answers: AnswerRecord[];
  block: BlockSelection;
  elapsedSeconds: number;
  xpEarned: number;
  progress: UserProgress;
}

export const PrintSummarySheet: React.FC<PrintSummarySheetProps> = ({
  sessionQuestions,
  answers,
  block,
  elapsedSeconds,
  xpEarned,
  progress,
}) => {
  const mistakeQuestions = resolveQuestionsByIds(progress.mistakeIds);
  const itemsToPrint = sessionQuestions.length > 0 ? sessionQuestions : mistakeQuestions;
  const answerById = new Map(answers.map((a) => [a.questionId, a]));
  const correctCount = answers.filter((a) => a.isCorrect).length;

  return (
    <section className="hidden print:block space-y-5 text-slate-900">
      <header className="border-b border-slate-300 pb-3">
        <div className="flex items-baseline justify-between">
          <h1 className="text-xl font-bold">PoliciaNacionalTest — Hoja de Repaso y Resultados</h1>
          <span className="text-xs text-slate-600">https://policianacionaltest.bastelar.com/</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-700 tabular-nums">
          <span>Opositor: {progress.playerName}</span>
          <span>Bloque: {sessionQuestions.length > 0 ? getBlockLabel(block) : 'Cola de fallos'}</span>
          {answers.length > 0 && (
            <>
              <span>
                Resultado: {correctCount}/{sessionQuestions.length} aciertos
              </span>
              <span>Tiempo: {formatSeconds(elapsedSeconds)}</span>
              <span>XP ganada: +{xpEarned} XP</span>
            </>
          )}
          <span>XP total: {progress.totalXp} XP</span>
        </div>
      </header>

      {itemsToPrint.length === 0 ? (
        <p className="text-sm text-slate-600">
          No hay preguntas activas en sesión ni fallos pendientes para imprimir.
        </p>
      ) : (
        <div className="space-y-4">
          {itemsToPrint.map((q, idx) => {
            const ans = answerById.get(q.id);
            const personalNote = progress.notes[q.id];
            return (
              <article key={q.id} className="print-card rounded-lg border border-slate-300 p-3.5">
                <div className="text-xs text-slate-600">
                  Pregunta {idx + 1} · {BLOCK_MAP[q.block].shortLabel} · {q.reference}
                  {ans ? ` · ${ans.isCorrect ? 'ACERTADA' : 'FALLADA'}` : ' · REPASO PENDIENTE'}
                </div>
                <h2 className="mt-1 text-sm font-bold text-slate-900">{q.question}</h2>
                <p className="mt-2 text-xs font-semibold text-slate-900">
                  Respuesta correcta: {q.options[q.correctIndex]}
                </p>
                {ans && !ans.isCorrect && (
                  <p className="mt-0.5 text-xs text-slate-700">
                    Tu respuesta: {q.options[ans.selectedIndex]}
                  </p>
                )}
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{q.explanation}</p>
                {personalNote && (
                  <p className="mt-1.5 border-t border-slate-200 pt-1 text-xs italic text-slate-700">
                    Nota personal: {personalNote}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
