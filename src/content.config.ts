import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Fields filled in the publishing form can arrive empty (""), so optional
// values accept empty strings and null and turn them into "not set".
const optionalText = z
  .string()
  .nullish()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));

const optionalLang = z
  .string()
  .nullish()
  .transform((v) => (v === 'en' || v === 'es' ? v : undefined));

const questions = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/questions' }),
  schema: z.object({
    title: z.string(),
    summary: optionalText,
    scope: z
      .string()
      .nullish()
      .transform((v) => (v === 'local' ? 'local' : 'global')),
    areas: z
      .union([z.array(z.string()), z.string()])
      .nullish()
      .transform((v) => (Array.isArray(v) ? v : v ? [v] : [])),
    language: optionalLang,
    opened: z.coerce.date(),
    draft: z.boolean().nullish().transform((v) => !!v),
  }),
});

const entries = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/entries' }),
  schema: z.object({
    title: z.string(),
    question: optionalText,
    date: z.coerce.date(),
    subtitle: optionalText,
    synthesis: z.boolean().nullish().transform((v) => !!v),
    language: optionalLang,
    cover: optionalText,
    draft: z.boolean().nullish().transform((v) => !!v),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    subtitle: optionalText,
    language: optionalLang,
    cover: optionalText,
    draft: z.boolean().nullish().transform((v) => !!v),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
  }),
});

export const collections = { questions, entries, notes, pages };
