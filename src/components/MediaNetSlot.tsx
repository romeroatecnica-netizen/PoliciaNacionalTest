import React from 'react';

interface MediaNetSlotProps {
  slotId: string;
  size: 'leaderboard' | 'rectangle';
}

export const MediaNetSlot: React.FC<MediaNetSlotProps> = ({slotId, size}) => {
  const minHeightClass = size === 'leaderboard' ? 'min-h-[104px]' : 'min-h-[250px]';
  const dimensionsLabel = size === 'leaderboard' ? '728×90 / adaptable' : '300×250 / adaptable';

  return (
    <aside
      aria-label="Espacio publicitario"
      className={`no-print w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 ${minHeightClass} flex flex-col items-center justify-center text-center`}
    >
      {/*
        Media.net Integration Slot (${slotId})
        Para activar en producción: inserta aquí el contenedor <div id="${slotId}"></div>
        y carga el script de Media.net (window._mNHandle.queue.push) en index.html.
        La altura mínima fija evita Cumulative Layout Shift (CLS = 0).
      */}
      <div id={slotId} className="w-full flex flex-col items-center justify-center gap-1">
        <span className="text-[11px] font-medium tracking-wide text-slate-400">
          Espacio publicitario · Media.net ({dimensionsLabel})
        </span>
        <span className="text-xs text-slate-500">
          Contenedor reservado sin desplazamiento de diseño (CLS 0) y oculto en impresión.
        </span>
      </div>
    </aside>
  );
};
