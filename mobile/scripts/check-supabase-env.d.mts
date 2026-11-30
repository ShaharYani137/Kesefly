// Types for check-supabase-env.mjs (used by its vitest test).
export function checkSupabaseEnv(env?: { url?: string; key?: string }): { errors: string[]; warnings: string[] };
