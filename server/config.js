import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const isProduction = process.env.NODE_ENV === 'production';

export const config = {
  port: Number(process.env.PORT || 3001),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  jwtSecret:
    process.env.JWT_SECRET ||
    (isProduction
      ? (() => {
          throw new Error('JWT_SECRET environment variable must be set in production.');
        })()
      : 'dev-only-edmo360-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  dbPath: process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.join(rootDir, 'data', 'edmo360.sqlite'),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  aiProvider: (process.env.AI_PROVIDER || 'template').toLowerCase(),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  rootDir,
  distDir: path.join(rootDir, 'dist'),
};
