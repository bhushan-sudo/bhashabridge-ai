import 'dotenv/config';
import { z } from 'zod';

/**
 * Single place where environment variables are read and validated.
 * The process exits with a readable message if a required variable is missing,
 * so a misconfigured deployment fails at boot instead of at request time.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),

  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),

  SARVAM_API_KEY: z.string().min(1),
  SARVAM_API_BASE_URL: z.string().url().default('https://api.sarvam.ai'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const missing = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n  ');
  console.error(`Invalid environment configuration:\n  ${missing}`);
  console.error('Copy server/.env.example to server/.env and fill in the values.');
  process.exit(1);
}

export const env = parsed.data;
