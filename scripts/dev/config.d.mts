export const API_URL: string;
export const DATA_DIR: string;
export function requireToken(): string;
export function frontendEnv(
  extra?: Record<string, string>,
): Record<string, string>;
