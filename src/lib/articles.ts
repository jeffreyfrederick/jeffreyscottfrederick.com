import { getCollection } from 'astro:content';

/** All articles, newest first. */
export async function getArticles() {
  const articles = await getCollection('articles');
  return articles.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
