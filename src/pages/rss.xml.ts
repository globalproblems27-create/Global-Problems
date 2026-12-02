import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import site from '../data/site.json';
import { loadSite, excerpt } from '../lib/content';

export async function GET(context: APIContext) {
  const { stream } = await loadSite();
  return rss({
    title: site.name,
    description: site.description,
    site: context.site!,
    items: stream.slice(0, 40).map((item) => ({
      title: item.title,
      pubDate: item.date,
      link: item.url,
      description: item.doc.data.subtitle ?? excerpt(item.doc.body, 280),
      categories: item.kind === 'entry' ? [item.question.title] : ['Note'],
    })),
  });
}
