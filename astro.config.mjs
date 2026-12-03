import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Public address of the site. Change it here (or set SITE_URL in the host)
// once you have your own domain.
const site = process.env.SITE_URL || 'https://global-problems.pages.dev';

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  integrations: [sitemap()],
});
