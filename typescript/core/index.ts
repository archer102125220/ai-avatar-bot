import { initAvatarBot } from './orchestrator';

// Note: `./types` is the Single Source of Truth (SSOT) for shared types.
// `./constants` re-exports companion types directly from `./types`, so `export *` resolves without conflict.
export * from './types';
export * from './store';
export * from './constants';
export * from './i18n';
export * from './brain';
export * from './speech';
export * from './skin';
export * from './tools';
export * from './plugins';
export * from './orchestrator';
export * from './ui';

export { initAvatarBot, initAvatarBot as createAvatarBot };
export default initAvatarBot;
