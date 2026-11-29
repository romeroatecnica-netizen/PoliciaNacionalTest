import React from 'react';
import type {AnswerRecord, ChallengePayload} from '../types/quiz';

interface JuegoRutaSvgProps {
  total: number;
  currentIndex: number;
  answers: AnswerRecord[];
  streak: number;
  xpEarned: number;
  rankTitle: string;
  rankProgressPercent: number;
  challenge: ChallengePayload | null;
}

export const JuegoRutaSvg: React.FC<JuegoRutaSvgProps> = ({
  total,
  currentIndex,
  answers,
  streak,
  xpEarned,
  rankTitle,
  rankProgressPercent,
  challenge,
}) => {
  const safeTotal = Math.max(1, total);
  const svgWidth = 760;
  const hasDuelBar = Boolean(challenge && challenge.m !== 'open');
  const svgHeight = hasDuelBar ? 156 : 112;
  const startX = 48;
  const endX = svgWidth - 48;
  const trackWidth = endX - startX;
  const stepX = safeTotal > 1 ? trackWidth / (safeTotal - 1) : 0;
  const routeY = 44;

  const answerMap = new Map<number, AnswerRecord>();
  answers.forEach((ans, idx) => {
    answerMap.set(idx, ans);
  });

  const correctSoFar = answers.filter((a) => a.isCorrect).length;
  const userRatio = Math.min(1, correctSoFar / safeTotal);
  const challengerRatio = challenge ? Math.min(1, challenge.s / safeTotal) : 0;

  const comboLabel =
    streak >= 5
      ? `¡Imparable ×${streak}!`
      : streak >= 3
        ? `¡En racha ×${streak}!`
        : `Racha ${streak}`;

  return (
    <div className="w-full rounded-xl border border-[#E2E8F0] bg-white p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2 font-medium text-slate-800">
          <span>Ruta de partida</span>
          <span aria-hidden="true">·</span>
          <span>Rango: {rankTitle}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums text-slate-500">Nivel {rankProgressPercent} %</span>
        </div>
        <div className="flex items-center gap-3 tabular-nums">
          <span className="font-semibold text-[#059669]">+{xpEarned} XP</span>
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>
          <span
            className={`font-semibold ${
              streak >= 3 ? 'text-[#D97706]' : 'text-[#1E40AF]'
            }`}
          >
            {comboLabel}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        role="img"
        aria-label={`Ruta de progreso de la partida: pregunta ${Math.min(currentIndex + 1, safeTotal)} de ${safeTotal}`}
        className="h-auto w-full select-none"
      >
        <rect x="1" y="1" width={svgWidth - 2} height={svgHeight - 2} rx="10" fill="#F8FAFC" stroke="#E2E8F0" />

        {/* Línea base de la ruta */}
        <line
          x1={startX}
          y1={routeY}
          x2={endX}
          y2={routeY}
          stroke="#CBD5E1"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Segmentos completados */}
        {Array.from({length: Math.max(0, safeTotal - 1)}).map((_, idx) => {
          const x1 = startX + idx * stepX;
          const x2 = startX + (idx + 1) * stepX;
          const ans = answerMap.get(idx);
          const stroke = ans ? (ans.isCorrect ? '#059669' : '#DC2626') : '#E2E8F0';
          return (
            <line
              key={`seg-${idx}`}
              x1={x1}
              y1={routeY}
              x2={x2}
              y2={routeY}
              stroke={stroke}
              strokeWidth="4"
              strokeLinecap="round"
            />
          );
        })}

        {/* Nodos de cada pregunta */}
        {Array.from({length: safeTotal}).map((_, idx) => {
          const cx = safeTotal === 1 ? svgWidth / 2 : startX + idx * stepX;
          const ans = answerMap.get(idx);
          const isCurrent = idx === currentIndex && !ans;

          let fill = '#FFFFFF';
          let stroke = '#CBD5E1';
          let textFill = '#64748B';
          let radius = 13;

          if (ans) {
            if (ans.isCorrect) {
              fill = '#059669';
              stroke = '#059669';
              textFill = '#FFFFFF';
            } else {
              fill = '#DC2626';
              stroke = '#DC2626';
              textFill = '#FFFFFF';
            }
          } else if (isCurrent) {
            fill = '#1E40AF';
            stroke = '#1E40AF';
            textFill = '#FFFFFF';
            radius = 15;
          }

          return (
            <g key={`node-${idx}`}>
              {isCurrent && (
                <circle cx={cx} cy={routeY} r={21} fill="none" stroke="#93C5FD" strokeWidth="2.5">
                  <animate
                    attributeName="r"
                    values="18;22;18"
                    dur="1.6s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.9;0.35;0.9"
                    dur="1.6s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
              <circle cx={cx} cy={routeY} r={radius} fill={fill} stroke={stroke} strokeWidth="2" />
              <text
                x={cx}
                y={routeY + 4}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
                fill={textFill}
              >
                {idx + 1}
              </text>
            </g>
          );
        })}

        {/* Barra de progreso de rango */}
        <text x={startX} y={86} fontSize="11" fontWeight="600" fill="#475569" fontFamily="DM Sans, sans-serif">
          Progreso de rango ({rankTitle})
        </text>
        <rect x={startX + 195} y={77} width={svgWidth - startX - 243} height="10" rx="5" fill="#E2E8F0" />
        <rect
          x={startX + 195}
          y={77}
          width={Math.max(8, ((svgWidth - startX - 243) * rankProgressPercent) / 100)}
          height="10"
          rx="5"
          fill={streak >= 3 ? '#059669' : '#1E40AF'}
          style={{transition: 'width 300ms ease'}}
        />

        {/* Pista paralela de duelo cuando hay reto con marca */}
        {hasDuelBar && challenge && (
          <g>
            <line x1={startX} y1={103} x2={endX} y2={103} stroke="#E2E8F0" strokeWidth="1" />
            <text
              x={startX}
              y={121}
              fontSize="11"
              fontWeight="700"
              fill="#D97706"
              fontFamily="DM Sans, sans-serif"
            >
              Carrera de duelo · Tú ({correctSoFar}/{safeTotal}) vs {challenge.n} ({challenge.s}/{safeTotal} en {challenge.t}s)
            </text>
            <rect x={startX} y={130} width={trackWidth} height="10" rx="5" fill="#FEF3C7" />
            <rect
              x={startX}
              y={130}
              width={Math.max(6, trackWidth * challengerRatio)}
              height="10"
              rx="5"
              fill="#D97706"
              opacity="0.45"
            />
            <rect
              x={startX}
              y={130}
              width={Math.max(6, trackWidth * userRatio)}
              height="10"
              rx="5"
              fill="#059669"
              style={{transition: 'width 300ms ease'}}
            />
          </g>
        )}
      </svg>
    </div>
  );
};
