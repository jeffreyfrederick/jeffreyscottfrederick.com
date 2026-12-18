// @ts-check
import { existsSync, readdirSync, statSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { site } from './src/data/site.ts';
import { projects, projectPath } from './src/data/projects.ts';

// Project pages live at the top level (/<slug>/), so a slug must not take an
// address another page already uses. Every top-level name in src/pages and
// public counts, so pages added later are covered too. "articles" and
// "articles.astro" both claim /articles/; dynamic routes like [slug] are skipped.
// A folder in public claims its address only if it has its own index.html, so
// public/rowan/guide/ (served at /rowan/guide/) leaves /rowan/ to Rowan's page.
/** @param {string} dir @param {string} name */
const claims = (dir, name) => {
  if (dir !== 'public') return true;
  const path = new URL(`./public/${name}`, import.meta.url);
  return !statSync(path).isDirectory() || existsSync(new URL(`./public/${name}/index.html`, import.meta.url));
};
const taken = new Set(
  ['src/pages', 'public']
    .flatMap((dir) => readdirSync(new URL(`./${dir}/`, import.meta.url)).filter((name) => claims(dir, name)))
    .filter((name) => !name.startsWith('[') && !name.startsWith('.'))
    .map((name) => name.replace(/\.(astro|md|mdx|html|ts|js)$/, '')),
);
// A project marked ownRoute is the exception: its page is src/pages/<slug>.astro.
for (const project of projects) {
  if (project.ownRoute) {
    if (!existsSync(new URL(`./src/pages/${project.slug}.astro`, import.meta.url))) {
      throw new Error(`Project "${project.title}" is marked ownRoute, but src/pages/${project.slug}.astro doesn't exist.`);
    }
    continue;
  }
  if (taken.has(project.slug)) {
    throw new Error(
      `Project "${project.title}" has slug "${project.slug}", which is already a top-level page. Choose another slug in src/data/projects.ts.`,
    );
  }
}

// The sitemap and canonical URLs need the production domain. If
// `site.url` in src/data/site.ts is null, both are skipped.
export default defineConfig({
  site: site.url ?? undefined,
  trailingSlash: 'ignore',
  integrations: site.url ? [sitemap()] : [],
  devToolbar: { enabled: false },
  // Old addresses: /projects/cartwave -> /cartwave/. On static hosting these
  // are small pages that forward the visitor (meta refresh with a canonical link).
  redirects: Object.fromEntries(projects.map((project) => [`/projects/${project.slug}`, projectPath(project)])),
});
