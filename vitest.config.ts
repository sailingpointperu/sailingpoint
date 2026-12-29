import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'
export default defineConfig({ resolve: { alias: { 'server-only': fileURLToPath(new URL('./tests/vacio.ts', import.meta.url)), '@': fileURLToPath(new URL('./src', import.meta.url)) } }, test: { env: { SUPABASE_URL: 'http://127.0.0.1:54321', SUPABASE_PUBLICA: process.env.LOCAL_PUBLICA ?? '' }, include: ['tests/**/*.test.ts'], testTimeout: 30000 } })
