declare const process: { env: { NODE_ENV?: string } };

/**
 * Detects whether the code is running in a non-production environment.
 * Preserves the literal `process.env.NODE_ENV` expression so downstream bundlers
 * (Vite / Nuxt / Next / Webpack) can statically replace and tree-shake it, while
 * safely falling back to `false` in bundler-less browser ESM CDN runtimes.
 */
export function isNonProductionEnv(): boolean {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
}
