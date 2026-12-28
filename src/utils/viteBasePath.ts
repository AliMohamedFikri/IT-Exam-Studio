export interface BasePathEnvInput {
  VITE_BASE_PATH?: string;
  GITHUB_ACTIONS?: string;
  GITHUB_REPOSITORY?: string;
}

function normalizeBasePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withoutEdgeSlashes = trimmed.replace(/^\/+|\/+$/g, '');
  return withoutEdgeSlashes ? `/${withoutEdgeSlashes}/` : '/';
}

/**
 * Resolves the Vite `base` public path in priority order:
 * 1. Explicit `VITE_BASE_PATH` override (e.g., `/IT-Exam-Studio/` or `/`).
 * 2. Automatic GitHub Pages subpath detection when running inside GitHub Actions:
 *    - `owner/owner.github.io` -> `/` (user or organization site)
 *    - `owner/<repo>` -> `/<repo>/` (project site)
 * 3. `/` fallback for local development and preview servers.
 */
export function resolveViteBasePath(env: BasePathEnvInput = {}): string {
  const explicit = env.VITE_BASE_PATH?.trim();
  if (explicit) {
    return normalizeBasePath(explicit);
  }

  if (env.GITHUB_ACTIONS === 'true' && env.GITHUB_REPOSITORY) {
    const parts = env.GITHUB_REPOSITORY.trim().split('/').filter(Boolean);
    const repo = parts[1];
    if (repo) {
      if (repo.toLowerCase().endsWith('.github.io')) {
        return '/';
      }
      return normalizeBasePath(repo);
    }
  }

  return '/';
}
