import { getCollection, type CollectionEntry } from 'astro:content';
import type { Lang } from './i18n';

export type QuestionDoc = CollectionEntry<'questions'>;
export type EntryDoc = CollectionEntry<'entries'>;
export type NoteDoc = CollectionEntry<'notes'>;

export interface EntryView {
  kind: 'entry';
  doc: EntryDoc;
  slug: string;
  url: string;
  question: QuestionView;
  week: number;
  isSynthesis: boolean;
  lang: Lang;
  date: Date;
  title: string;
}

export interface NoteView {
  kind: 'note';
  doc: NoteDoc;
  slug: string;
  url: string;
  lang: Lang;
  date: Date;
  title: string;
}

export interface QuestionView {
  doc: QuestionDoc;
  slug: string;
  url: string;
  title: string;
  lang: Lang;
  entries: EntryView[];
  closed: boolean;
  synthesis?: EntryView;
  lastActivity: Date;
}

// Drafts show while working locally and never on the public site.
const isVisible = (d: { draft?: boolean }) => import.meta.env.DEV || !d.draft;

// The publishing form stores the question as a file path
// ("src/content/questions/my-question.md"); keep only the file name.
export function slugOf(value?: string) {
  if (!value) return undefined;
  const base = value.split(/[\\/]/).pop() ?? value;
  return base.replace(/\.(md|mdx)$/i, '').toLowerCase();
}

let cache: Promise<Site> | undefined;

export interface Site {
  questions: QuestionView[];
  entries: EntryView[]; // newest first
  notes: NoteView[]; // newest first
  stream: (EntryView | NoteView)[]; // entries and notes, newest first
}

async function build(): Promise<Site> {
  const qDocs = await getCollection('questions', ({ data }) => isVisible(data));
  const eDocs = (await getCollection('entries', ({ data }) => isVisible(data))).sort(
    (a, b) => a.data.date.valueOf() - b.data.date.valueOf() || a.id.localeCompare(b.id),
  );
  const nDocs = await getCollection('notes', ({ data }) => isVisible(data));

  const byId = new Map<string, QuestionView>();
  for (const doc of qDocs) {
    byId.set(doc.id.toLowerCase(), {
      doc,
      slug: doc.id,
      url: `/questions/${doc.id}/`,
      title: doc.data.title,
      lang: doc.data.language ?? 'en',
      entries: [],
      closed: false,
      lastActivity: doc.data.opened,
    });
  }

  const entries: EntryView[] = [];
  for (const doc of eDocs) {
    const q = byId.get(slugOf(doc.data.question) ?? '');
    if (!q) {
      console.warn(`[global-problems] Entry "${doc.data.title}" has no matching question and was skipped.`);
      continue;
    }
    const view: EntryView = {
      kind: 'entry',
      doc,
      slug: doc.id,
      url: `/entries/${doc.id}/`,
      question: q,
      week: q.entries.length + 1,
      isSynthesis: doc.data.synthesis,
      lang: doc.data.language ?? q.lang,
      date: doc.data.date,
      title: doc.data.title,
    };
    q.entries.push(view);
    if (view.isSynthesis) {
      q.closed = true;
      q.synthesis = view;
    }
    if (view.date > q.lastActivity) q.lastActivity = view.date;
    entries.push(view);
  }

  const questions = [...byId.values()].sort(
    (a, b) => Number(a.closed) - Number(b.closed) || b.lastActivity.valueOf() - a.lastActivity.valueOf(),
  );

  const notes: NoteView[] = nDocs
    .map((doc) => ({
      kind: 'note' as const,
      doc,
      slug: doc.id,
      url: `/notes/${doc.id}/`,
      lang: doc.data.language ?? 'en',
      date: doc.data.date,
      title: doc.data.title,
    }))
    .sort((a, b) => b.date.valueOf() - a.date.valueOf());

  entries.reverse();
  const stream = [...entries, ...notes].sort((a, b) => b.date.valueOf() - a.date.valueOf());
  return { questions, entries, notes, stream };
}

export function loadSite() {
  if (!cache || import.meta.env.DEV) cache = build();
  return cache;
}

export function readingMinutes(body?: string) {
  const words = (body ?? '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

// Plain-text preview from the start of a markdown body.
export function excerpt(body?: string, max = 170) {
  const text = (body ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^>\s?\[![A-Z]+\]/gm, ' ')
    .replace(/[#>*_`~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  return text.slice(0, text.lastIndexOf(' ', max)).replace(/[,.;:]$/, '') + '…';
}
