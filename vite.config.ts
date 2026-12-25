import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
  "img-src 'self' data: blob: https:", "connect-src 'self' blob: https://*.supabase.co wss://*.supabase.co https://tiles.openfreemap.org", "worker-src 'self' blob:",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'",
].join('; ')

/** Adds the content security policy and an offline service worker that precaches the built files. */
function pages(): Plugin {
  return {
    name: 'pages', apply: 'build',
    transformIndexHtml: html => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter(f => !f.endsWith('.map') && f !== 'index.html')
      const version = createHash('sha256').update(files.join()).digest('hex').slice(0, 12)
      const source = readFileSync('src/sw.js', 'utf8').replace('__FILES__', JSON.stringify(['./', 'icon-192.png', ...files])).replace('__VERSION__', version)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig(({ mode }) => {
  const standalone = mode === 'standalone'
  const seed = process.env.TRIP_SEED ?? 'private/trip.json'
  if (standalone && !existsSync(seed)) throw new Error(`Standalone build needs ${seed}`)
  return {
    base: './',
    plugins: [react(), tailwind(), standalone ? viteSingleFile() : pages()],
    resolve: { alias: { '#seed': resolve(standalone ? seed : 'src/data/no-seed.json') } },
    build: standalone ? { outDir: 'dist-standalone', assetsInlineLimit: 1e8 } : { outDir: 'dist', chunkSizeWarningLimit: 900 },
    test: { include: ['tests/**/*.test.ts', 'private/**/*.test.ts'], testTimeout: 30000 },
  }
})
