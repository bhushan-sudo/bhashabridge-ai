import 'dotenv/config';
import { z } from 'zod';

/**
 * Single place where environment variables are read and validated.
 * A missing or malformed variable stops the process at boot with a readable
 * list of what is wrong, instead of failing later on the first request.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),

  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  SARVAM_API_KEY: z.string().min(1),
  SARVAM_API_BASE_URL: z.string().url().default('https://api.sarvam.ai'),
  SARVAM_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  SARVAM_LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),

  // Model ids - empty means "use the default from config/constants.js".
  SARVAM_TRANSLATE_MODEL: z.string().trim().default(''),
  SARVAM_TRANSLATE_FALLBACK_MODEL: z.string().trim().default(''),
  SARVAM_STT_MODEL: z.string().trim().default(''),
  SARVAM_TTS_MODEL: z.string().trim().default(''),
  SARVAM_LLM_MODEL: z.string().trim().default(''),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  MAX_AUDIO_SIZE_MB: z.coerce.number().int().positive().default(10),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  console.error(`Invalid environment configuration:\n${problems}`);
  console.error('Copy backend/.env.example to backend/.env and fill in the values.');
  process.exit(1);
}

export const env = parsed.data;

/** CLIENT_ORIGIN may hold several origins separated by commas. */
export const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
