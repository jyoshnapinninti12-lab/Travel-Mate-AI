import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parsePositiveInt(value, fallback) {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();

export const config = {
  port: parsePositiveInt(process.env.PORT, 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  supabaseUrl,
  supabaseAnonKey,
  supabaseServiceRoleKey,
  authMode: supabaseUrl && supabaseAnonKey ? 'supabase' : 'local',
  storageMode: supabaseUrl && supabaseAnonKey ? 'supabase' : 'local',
  geminiApiKey,
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
  geminiTimeoutMs: parsePositiveInt(process.env.GEMINI_TIMEOUT_MS, 20000),
  aiMode: geminiApiKey ? 'gemini' : 'mock',
  localAuthSecret:
    (process.env.LOCAL_AUTH_SECRET || '').trim() ||
    crypto.createHash('sha256').update(`travelmate-ai-local-${process.cwd()}`).digest('hex'),
  localStorePath:
    process.env.LOCAL_STORE_PATH ||
    path.resolve(__dirname, '../data/local-store.json'),
};
