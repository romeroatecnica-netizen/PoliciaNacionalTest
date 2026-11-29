import React from 'react';
import {ExternalLink} from 'lucide-react';
import {AFFILIATE_DISCLOSURE, RECOMMENDED_PRODUCTS} from '../config/affiliates';

const TemarioBookSvgThumbnail: React.FC = () => (
  <svg
    viewBox="0 0 160 160"
    role="img"
    aria-label="Manual de temario y test Policía Nacional"
    className="h-full w-full"
  >
    <rect width="160" height="160" fill="#F8FAFC" />
    <rect x="34" y="20" width="92" height="120" rx="6" fill="#1E3A8A" />
    <rect x="34" y="20" width="14" height="120" rx="3" fill="#172554" />
    <rect x="54" y="34" width="60" height="4" rx="2" fill="#F59E0B" />
    <text
      x="84"
      y="58"
      textAnchor="middle"
      fontSize="11"
      fontWeight="700"
      fill="#FFFFFF"
      fontFamily="Plus Jakarta Sans, sans-serif"
    >
      POLICÍA
    </text>
    <text
      x="84"
      y="73"
      textAnchor="middle"
      fontSize="11"
      fontWeight="700"
      fill="#FFFFFF"
      fontFamily="Plus Jakarta Sans, sans-serif"
    >
      NACIONAL
    </text>
    <rect x="56" y="84" width="56" height="1" fill="#93C5FD" opacity="0.5" />
    <text
      x="84"
      y="102"
      textAnchor="middle"
      fontSize="8.5"
      fontWeight="500"
      fill="#E2E8F0"
      fontFamily="DM Sans, sans-serif"
    >
      Temario y Test
    </text>
    <text
      x="84"
      y="115"
      textAnchor="middle"
      fontSize="8.5"
      fontWeight="500"
      fill="#FCD34D"
      fontFamily="DM Sans, sans-serif"
    >
      Psicotécnicos
    </text>
    <rect x="122" y="26" width="5" height="108" rx="1" fill="#E2E8F0" />
  </svg>
);

export const AffiliateStrip: React.FC = () => {
  return (
    <section
      aria-labelledby="affiliate-heading"
      className="no-print rounded-xl border border-[#E2E8F0] bg-white p-6"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2 id="affiliate-heading" className="text-lg font-bold text-slate-900">
            Material de estudio y equipo recomendado para opositores
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Selección práctica en Amazon España de alta conversión para preparar temario, psicotécnicos y pruebas físicas.
          </p>
        </div>
        <span className="text-xs text-slate-500">Enlaces patrocinados · Amazon.es</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {RECOMMENDED_PRODUCTS.map((product) => (
          <a
            key={product.id}
            href={product.affiliateUrl}
            target="_blank"
            rel="sponsored nofollow noopener"
            className="group flex flex-col justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 transition-colors hover:border-[#1E40AF] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
          >
            <div>
              <div className="mb-3 aspect-square w-full overflow-hidden rounded-md border border-slate-200 bg-white">
                {product.svgVariant === 'book' ? (
                  <TemarioBookSvgThumbnail />
                ) : (
                  <img
                    src={product.imageSrc}
                    alt={product.imageAlt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                )}
              </div>
              <p className="text-xs font-medium text-slate-500">{product.categoryLabel}</p>
              <h3 className="mt-1 text-sm font-bold leading-snug text-slate-900 group-hover:text-[#1E40AF]">
                {product.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{product.subtitle}</p>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5">
              <div>
                <span className="block text-[11px] text-slate-500">Precio orientativo</span>
                <span className="tabular-nums text-base font-bold text-slate-900">
                  {product.priceLabel}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#1E40AF] px-2.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors group-hover:bg-[#1E3A8A]">
                Ver en Amazon.es
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </a>
        ))}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">{AFFILIATE_DISCLOSURE}</p>
    </section>
  );
};
