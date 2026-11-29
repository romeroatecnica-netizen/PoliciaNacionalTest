export const AMAZON_AFFILIATE_TAG = 'bastelar-21';
export const AMAZON_ES_ORIGIN = 'https://www.amazon.es';

/**
 * Fuerza exclusivamente el dominio https://www.amazon.es y el parámetro tag=bastelar-21
 * en cualquier enlace de producto o búsqueda hacia Amazon España.
 */
export function buildAmazonEsAffiliateUrl(pathOrSearch: string): string {
  const trimmed = pathOrSearch.trim();
  let url: URL;

  if (/^https?:\/\//i.test(trimmed)) {
    const parsed = new URL(trimmed);
    url = new URL(`${parsed.pathname}${parsed.search}${parsed.hash}`, AMAZON_ES_ORIGIN);
  } else {
    const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    url = new URL(normalizedPath, AMAZON_ES_ORIGIN);
  }

  url.protocol = 'https:';
  url.hostname = 'www.amazon.es';
  url.searchParams.set('tag', AMAZON_AFFILIATE_TAG);
  return url.toString();
}

export interface AffiliateProduct {
  id: string;
  title: string;
  subtitle: string;
  priceLabel: string;
  categoryLabel: string;
  imageSrc?: string;
  imageAlt: string;
  svgVariant?: 'book';
  affiliateUrl: string;
}

export const AFFILIATE_DISCLOSURE =
  'Aviso de afiliados: Como Afiliado de Amazon, PoliciaNacionalTest percibe ingresos por las compras adscritas que cumplen los requisitos aplicables. Los precios mostrados son orientativos y pueden variar en Amazon.es.';

export const RECOMMENDED_PRODUCTS: AffiliateProduct[] = [
  {
    id: 'casio-cronometro',
    title: 'Reloj Cronómetro Deportivo Digital Casio',
    subtitle: 'Control de tiempos en examen y pruebas físicas sin móvil',
    priceLabel: '19,95 €',
    categoryLabel: 'Top ventas estudio y físicas',
    imageSrc: '/src/assets/images/product_reloj_cronometro_1795935143681.jpg',
    imageAlt: 'Reloj cronómetro deportivo digital negro para oposiciones',
    affiliateUrl: buildAmazonEsAffiliateUrl('/s?k=Casio+reloj+cronometro+digital+deportivo+oposiciones'),
  },
  {
    id: 'auriculares-anc',
    title: 'Auriculares Inalámbricos Cancelación de Ruido',
    subtitle: 'Aislamiento acústico para sesiones de test y psicotécnicos',
    priceLabel: '49,99 €',
    categoryLabel: 'Alta demanda en estudio',
    imageSrc: '/src/assets/images/product_auriculares_anc_1795935142811.jpg',
    imageAlt: 'Auriculares inalámbricos con cancelación de ruido para estudiar',
    affiliateUrl: buildAmazonEsAffiliateUrl('/s?k=auriculares+inalambricos+cancelacion+ruido+estudio'),
  },
  {
    id: 'pack-subrayadores',
    title: 'Pack Subrayadores Pastel STABILO + Cuaderno A4',
    subtitle: 'Organiza Constitución, Penal y tu cuaderno de fallos por colores',
    priceLabel: '14,90 €',
    categoryLabel: 'Imprescindible papelería',
    imageSrc: '/src/assets/images/product_pack_estudio_1795935144083.jpg',
    imageAlt: 'Set de subrayadores pastel y cuaderno A4 para esquemas',
    affiliateUrl: buildAmazonEsAffiliateUrl('/s?k=stabilo+boss+pastel+pack+cuaderno+A4+oposiciones'),
  },
  {
    id: 'temario-test-cnp',
    title: 'Temario y Test Policía Nacional Escala Básica',
    subtitle: 'Baterías de test oficiales y psicotécnicos en papel actualizado',
    priceLabel: '34,90 €',
    categoryLabel: 'Temario y psicotécnicos',
    imageAlt: 'Manual de temario, test y psicotécnicos para Policía Nacional Escala Básica',
    svgVariant: 'book',
    affiliateUrl: buildAmazonEsAffiliateUrl('/s?k=temario+test+psicotecnicos+policia+nacional+escala+basica'),
  },
];
