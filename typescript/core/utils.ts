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

/**
 * Assigns a property on `target` using standard ES6 `Reflect.set` without throwing
 * `TypeError` on frozen, getter-only, non-extensible objects, or strict `Proxy` traps
 * returning `false`. Emits a diagnostic `console.warn` in non-production environments
 * when assignment is rejected while preserving any explicit exceptions thrown by custom setters.
 */
export function assignPropertySafely(
  target: unknown,
  propertyKey: PropertyKey,
  value: unknown,
  warningContext?: string
): boolean {
  if (typeof target !== 'object' || target === null) {
    return false;
  }
  const didAssign = Reflect.set(target, propertyKey, value);
  if (didAssign === false && isNonProductionEnv() === true) {
    const label =
      typeof warningContext === 'string' && warningContext !== ''
        ? warningContext
        : 'object';
    console.warn(
      `[AvatarBot] Property "${String(propertyKey)}" on ${label} is read-only or non-extensible; skipping assignment.`
    );
  }
  return didAssign;
}
