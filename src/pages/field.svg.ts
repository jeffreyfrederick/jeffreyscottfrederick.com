import type { APIRoute } from 'astro';
import { buildFieldSvg } from '../lib/field';

/** The background grid, generated once at build time as a static file. */
export const GET: APIRoute = () =>
  new Response(buildFieldSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
