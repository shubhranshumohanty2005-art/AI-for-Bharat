export interface ProdEnvLogger {
  log: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

export interface CheckProdEnvResult {
  ok: boolean;
  warnings: string[];
  errors: string[];
  strippedVars: string[];
}

export const LEAKED_EMULATOR_ENV_VARS: readonly string[];
export const REQUIRED_PUBLIC_FIREBASE_VARS: readonly string[];

export function checkAndSanitizeProdEnv(
  env?: Record<string, string | undefined>,
  logger?: ProdEnvLogger
): CheckProdEnvResult;
