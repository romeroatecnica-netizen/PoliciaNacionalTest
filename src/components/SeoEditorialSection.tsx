import React, {useState} from 'react';
import {ChevronDown} from 'lucide-react';

interface FaqEntry {
  question: string;
  answer: string;
}

const FAQ_ENTRIES: FaqEntry[] = [
  {
    question: '¿Cómo funciona el reto de test de Policía Nacional por WhatsApp sin registro?',
    answer:
      'En cualquier momento o al terminar una partida, PoliciaNacionalTest empaqueta los identificadores exactos de tus preguntas junto con tus aciertos, segundos totales, XP y racha en el parámetro #c= de la URL. Al enviar ese enlace por WhatsApp o copiarlo, tu compañero juega exactamente la misma tanda en su navegador, compara su marca contra la tuya y puede enviarte una revancha inmediata.',
  },
  {
    question: '¿Qué bloques del temario de Escala Básica cubre este entrenador?',
    answer:
      'Incluye preguntas tipo test repartidas en cinco grandes bloques: Constitucional y Organización (CE, Corona, Cortes, Ministerio del Interior y LO 2/1986), Penal y Procesal (Código Penal y LECrim), Seguridad Ciudadana y Extranjería (LO 4/2015 y LO 4/2000), Ciencias Sociales y Deontología (Derechos Humanos, sociología, violencia de género y ciberseguridad) y Psicotécnicos y Razonamiento.',
  },
  {
    question: '¿Puedo practicar sin vidas si estoy repasando un tema nuevo?',
    answer:
      'Sí. Antes de iniciar la ronda puedes elegir entre el modo de 3 corazones (ideal para exigir concentración y simular presión de examen) o el modo Práctica libre sin límite de vidas. Si te quedas sin corazones durante una sesión, también puedes pasar a Práctica libre al instante para terminar el bloque.',
  },
  {
    question: '¿Cómo funciona el repaso específico de preguntas falladas y las notas?',
    answer:
      'Cada vez que fallas una pregunta se añade automáticamente a tu cola de Repaso de fallos en localStorage. Puedes lanzar sesiones centradas únicamente en esos fallos y añadir tus propios apuntes o reglas mnemotécnicas en cada pregunta; cuando vuelvas a acertar una pregunta en repaso, sale de la cola pendiente.',
  },
  {
    question: '¿Sustituye este juego al temario oficial o a las actualizaciones del BOE?',
    answer:
      'No. PoliciaNacionalTest es un juego de preguntas tipo test diseñado como entrenamiento diario ágil, consolidación de conceptos y duelos entre opositores en España. Contrastar siempre artículos concretos, plazos procesales y posibles reformas legislativas con el Boletín Oficial del Estado (BOE) y las bases oficiales de tu convocatoria es imprescindible.',
  },
];

export const SeoEditorialSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="como-funciona"
      aria-labelledby="editorial-seo-heading"
      className="no-print space-y-8 rounded-xl border border-[#E2E8F0] bg-white p-6 md:p-8"
    >
      <div className="max-w-3xl">
        <h2 id="editorial-seo-heading" className="text-2xl font-bold tracking-tight text-slate-900">
          Cómo entrenar test de Policía Nacional en sesiones cortas y retar por WhatsApp
        </h2>
        <p className="mt-2 text-base leading-relaxed text-slate-600">
          Preparar las oposiciones a Policía Nacional exige constancia diaria más que maratones agotadores.
          Dividir el estudio en micro-sesiones de 6, 8 o 10 preguntas con retroalimentación inmediata y
          duelos cronometrados mantiene la adherencia y acelera la lectura rápida de enunciados.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <article className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="text-base font-bold text-slate-900">
            01. Sesiones breves estilo Duolingo sin quemarse
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">
            Alternar bloques jurídicos (Constitucional, Penal y Procesal, Seguridad Ciudadana y Extranjería)
            con Ciencias Sociales y Psicotécnicos evita la fatiga cognitiva. La acumulación de XP, la racha
            diaria y el modo de 3 corazones o Práctica libre te permiten adaptar la exigencia al momento
            del día.
          </p>
        </article>

        <article className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="text-base font-bold text-slate-900">
            02. Repaso de fallos y lectura rápida de enunciados
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">
            En el examen oficial de Escala Básica muchos fallos nacen de leer con prisa palabras clave
            como «en todo caso», «salvo», «máximo de 6 horas» o «imprudencia». Al revisar la explicación
            inmediata tras cada respuesta y entrenar en el modo Repasar fallos fijas el artículo exacto y
            puedes guardar notas personales en local.
          </p>
        </article>

        <article className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="text-base font-bold text-slate-900">
            03. Retos compartibles por enlace y WhatsApp (#c=...)
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">
            Estudiar acompañado multiplica el compromiso. Al concluir una ronda puedes enviar un reto
            directo por WhatsApp con tus aciertos y segundos codificados en la URL. Quien abra el enlace
            jugará exactamente las mismas preguntas, verá tu marca a batir en el esquema de duelo y podrá
            devolverte la revancha al instante.
          </p>
        </article>

        <article className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="text-base font-bold text-slate-900">
            04. Contrasta siempre con el temario oficial vigente
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">
            Las normas penales, procesales, orgánicas y de extranjería en España pueden sufrir
            modificaciones entre convocatorias. Utiliza este juego como repaso rápido y verifica
            siempre los preceptos y reformas en el BOE y en tu temario oficial actualizado de la
            División de Formación y Perfeccionamiento.
          </p>
        </article>
      </div>

      <div id="preguntas-frecuentes" className="border-t border-slate-200 pt-6">
        <h3 className="text-lg font-bold text-slate-900">Preguntas frecuentes</h3>
        <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
          {FAQ_ENTRIES.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={faq.question}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 py-3.5 text-left text-sm font-semibold text-slate-900 transition-colors hover:text-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-[#1E40AF]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="pb-4 pr-6 text-sm leading-relaxed text-slate-600">{faq.answer}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 text-xs leading-relaxed text-slate-600">
        Juego de test y simulador educativo para oposiciones a Policía Nacional en España 100 % en
        cliente. Los retos viajan codificados en el enlace sin servidor, y todo tu progreso, racha y
        notas se guardan en local en tu navegador sin llamadas a APIs de IA.
      </div>
    </section>
  );
};
