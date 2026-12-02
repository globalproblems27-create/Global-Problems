export type Lang = 'en' | 'es';

export const AREAS: Record<string, Record<Lang, string>> = {
  ai: { en: 'AI', es: 'IA' },
  engineering: { en: 'Engineering', es: 'Ingeniería' },
  psychology: { en: 'Psychology', es: 'Psicología' },
  'game-theory': { en: 'Game theory', es: 'Teoría de juegos' },
  politics: { en: 'Politics', es: 'Política' },
};

const STRINGS = {
  en: {
    open: 'Open',
    closed: 'Closed',
    week: 'Week',
    synthesis: 'Synthesis',
    global: 'Global',
    local: 'Local',
    minRead: 'min read',
    entries: 'entries',
    entry: 'entry',
    opened: 'Opened',
    stillExploring: 'Still exploring',
    stillExploringText: 'A new entry arrives every week. The synthesis will close this question with what I learned and what stays open.',
    readSynthesis: 'If you read one thing, read this',
    related: 'Related questions',
    backTo: 'Back to the question',
    next: 'Next',
    previous: 'Previous',
    note: 'Note',
  },
  es: {
    open: 'Abierta',
    closed: 'Cerrada',
    week: 'Semana',
    synthesis: 'Síntesis',
    global: 'Global',
    local: 'Local',
    minRead: 'min de lectura',
    entries: 'entradas',
    entry: 'entrada',
    opened: 'Abierta el',
    stillExploring: 'Sigo explorando',
    stillExploringText: 'Cada semana llega una entrada nueva. La síntesis cerrará esta pregunta con lo que aprendí y lo que sigue abierto.',
    readSynthesis: 'Si lees una sola cosa, que sea esta',
    related: 'Preguntas relacionadas',
    backTo: 'Volver a la pregunta',
    next: 'Siguiente',
    previous: 'Anterior',
    note: 'Nota',
  },
} as const;

export type Strings = { [K in keyof (typeof STRINGS)['en']]: string };

export function t(lang: Lang): Strings {
  return STRINGS[lang];
}

export function fmtDate(d: Date, lang: Lang, style: 'long' | 'short' = 'long') {
  const opts: Intl.DateTimeFormatOptions =
    style === 'short'
      ? { month: 'short', day: 'numeric', timeZone: 'UTC' }
      : { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' };
  return new Intl.DateTimeFormat(lang === 'es' ? 'es' : 'en-US', opts).format(d);
}

export function areaLabels(areas: string[], lang: Lang) {
  return areas.map((a) => AREAS[a]?.[lang] ?? a);
}
