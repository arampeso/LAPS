/** @file vite.config.ts
 * @brief Konfiguriert Vorschau, lokale Texterkennung und den Build von LAPS.
 */
import react from '@vitejs/plugin-react'
import { texterkennung } from './dev/texterkennung.ts'
import { defineConfig } from 'vitest/config'
import { phoneTransfer } from './dev/phoneTransfer.ts'

// Uploaded files are drawn on the website. Even if one of them contains a script, the browser
// does not run it. Only for the build, because the development server needs such scripts.
const contentPolicy = {
  name: 'content-policy',
  apply: 'build' as const,
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "script-src 'self'; worker-src 'self' blob:; base-uri 'self'",
      },
      injectTo: 'head-prepend' as const,
    },
  ],
}

export default defineConfig({
  plugins: [react(), contentPolicy, phoneTransfer(), texterkennung()],
  server: { proxy: { '/api': 'http://localhost:8000' } },
  test: { environment: 'jsdom' },
})
