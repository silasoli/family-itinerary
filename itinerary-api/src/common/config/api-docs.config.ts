/**
 * Whether to serve the API docs (Swagger UI at /docs). They are opt-in, so a
 * deploy that leaves API_DOCS_ENABLED unset keeps them off, and Vercel's
 * production environment never serves them, even with the flag on.
 */
export function isApiDocsEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.VERCEL_ENV === 'production') return false;
  return env.API_DOCS_ENABLED?.trim().toLowerCase() === 'true';
}
