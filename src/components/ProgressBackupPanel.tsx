import React, {useRef, useState} from 'react';
import {Download, Printer, RotateCcw, Upload} from 'lucide-react';
import {getBlockLabel} from '../utils/challengeCodec';
import {formatSeconds, sanitizeProgress} from '../utils/storage';
import type {UserProgress} from '../types/quiz';

interface ProgressBackupPanelProps {
  progress: UserProgress;
  onImportProgress: (next: UserProgress) => void;
  onResetProgress: () => void;
  onStartMistakesReview: () => void;
  onPrintSummary: () => void;
}

export const ProgressBackupPanel: React.FC<ProgressBackupPanelProps> = ({
  progress,
  onImportProgress,
  onResetProgress,
  onStartMistakesReview,
  onPrintSummary,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const accuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : 0;

  const handleExportJson = () => {
    const payload = {
      app: 'PoliciaNacionalTest',
      exportedAt: new Date().toISOString(),
      progress,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `policianacionaltest-progreso-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({type: 'ok', text: 'Copia JSON exportada correctamente.'});
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const rawProgress =
        parsed && typeof parsed === 'object' && 'progress' in parsed ? parsed.progress : parsed;
      const sanitized = sanitizeProgress(rawProgress);
      onImportProgress(sanitized);
      setFeedback({
        type: 'ok',
        text: `Progreso importado: ${sanitized.totalXp} XP y ${sanitized.mistakeIds.length} fallos pendientes.`,
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'El archivo seleccionado no contiene un JSON válido de PoliciaNacionalTest.',
      });
    }
  };

  return (
    <section
      aria-labelledby="backup-heading"
      className="no-print rounded-xl border border-[#E2E8F0] bg-white p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 id="backup-heading" className="text-lg font-bold text-slate-900">
            Progreso guardado en local, copia JSON e impresión
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tu historial, cola de fallos y notas personales permanecen en tu navegador con respaldo exportable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Exportar JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Importar JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
            aria-label="Importar archivo JSON de progreso"
          />

          <button
            type="button"
            onClick={onPrintSummary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Imprimir repaso
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-4 rounded-lg border px-3 py-2 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-[#059669]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
          <span className="block text-xs text-slate-500">XP acumulada</span>
          <span className="mt-1 block tabular-nums text-xl font-bold text-[#059669]">
            {progress.totalXp} XP
          </span>
        </div>
        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
          <span className="block text-xs text-slate-500">Precisión global</span>
          <span className="mt-1 block tabular-nums text-xl font-bold text-slate-900">
            {accuracy} %
          </span>
        </div>
        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
          <span className="block text-xs text-slate-500">Mejor racha</span>
          <span className="mt-1 block tabular-nums text-xl font-bold text-[#1E40AF]">
            {progress.bestAnswerStreak} seguidas
          </span>
        </div>
        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
          <span className="block text-xs text-slate-500">Fallos para repasar</span>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="tabular-nums text-xl font-bold text-[#D97706]">
              {progress.mistakeIds.length}
            </span>
            {progress.mistakeIds.length > 0 && (
              <button
                type="button"
                onClick={onStartMistakesReview}
                className="text-xs font-semibold text-[#1E40AF] underline-offset-2 hover:underline whitespace-nowrap shrink-0"
              >
                Repasar ahora
              </button>
            )}
          </div>
        </div>
      </div>

      {progress.history.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-bold text-slate-900">Últimas sesiones y retos</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Bloque</th>
                  <th className="py-2 pr-4 font-medium">Modo</th>
                  <th className="py-2 pr-4 font-medium">Aciertos</th>
                  <th className="py-2 pr-4 font-medium">Tiempo</th>
                  <th className="py-2 pr-4 font-medium">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {progress.history.slice(0, 6).map((item) => (
                  <tr key={item.id} className="text-slate-700">
                    <td className="py-2 pr-4 font-medium text-slate-900">
                      {getBlockLabel(item.block)}
                    </td>
                    <td className="py-2 pr-4">
                      {item.mode === 'challenge'
                        ? `Reto vs ${item.challengerName || 'Opositor'}`
                        : 'Entrenamiento'}
                    </td>
                    <td className="py-2 pr-4 tabular-nums font-semibold">
                      {item.correct}/{item.total}
                    </td>
                    <td className="py-2 pr-4 tabular-nums">{formatSeconds(item.seconds)}</td>
                    <td className="py-2 pr-4 tabular-nums font-semibold text-[#059669]">
                      +{item.xpEarned} XP
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
        <span>
          Sesiones completadas: <strong className="tabular-nums text-slate-800">{progress.sessionsCompleted}</strong> ·
          Racha diaria: <strong className="tabular-nums text-slate-800">{progress.dailyStreak} días</strong>
        </span>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reiniciar progreso local
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-red-700 font-medium">¿Borrar XP, historial y fallos?</span>
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
                setFeedback({type: 'ok', text: 'Progreso local restablecido.'});
              }}
              className="rounded bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
