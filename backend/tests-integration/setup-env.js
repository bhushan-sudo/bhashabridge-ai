// Loaded first by the live integration tests.
// dotenv reads backend/.env; if the file is missing, placeholders keep
// config/env.js from exiting at boot - the tests then skip, because the key
// is a placeholder and not a real Sarvam key.
import 'dotenv/config';

process.env.SUPABASE_URL ||= 'https://placeholder.supabase.co';
process.env.SUPABASE_ANON_KEY ||= 'placeholder';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'placeholder';
process.env.SARVAM_API_KEY ||= 'placeholder';
