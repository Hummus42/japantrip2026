import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
  "img-src 'self' data: blob: https:", "connect-src 'self' blob: https://*.supabase.co wss://*.supabase.co https://tiles.openfreemap.org https://raw.githubusercontent.com", "worker-src 'self' blob:",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'",
].join('; ')

/** Adds the content security policy and an offline service worker that precaches the built files. */
function pages(): Plugin {
  return {
    name: 'pages', apply: 'build',
    transformIndexHtml: html => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
    // Listed from what was really written. The bundler can still drop a file late, and one missing file stops the whole offline copy.
    writeBundle({ dir }) {
      const files = readdirSync(dir!, { recursive: true, encoding: 'utf8' }).filter(f => f.startsWith('assets/') && !f.endsWith('.map') && statSync(resolve(dir!, f)).isFile()).sort()
      const version = createHash('sha256').update(files.join() + readFileSync('src/sw.js', 'utf8')).digest('hex').slice(0, 12)
      writeFileSync(resolve(dir!, 'sw.js'), readFileSync('src/sw.js', 'utf8').replace('__FILES__', JSON.stringify(['./', 'icon-192.png', ...files])).replace('__VERSION__', version))
    },
  }
}

/** The battle simulator carries data for checking teams and for other games. Battles here never read it, and it is most of the size. */
function slimSimulator(): Plugin {
  return {
    name: 'slim-simulator', enforce: 'pre', apply: 'build',
    transform(code, id) {
      if (!/@pkmn\/sim\/build\/esm\/data\/(learnsets|legality|pokemongo|mods\/\w+\/(learnsets|legality))\.mjs/.test(id)) return
      const names = [...code.matchAll(/export\s*\{([^}]*)\}/g)].flatMap(m => m[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()!)).concat([...code.matchAll(/export\s+(?:const|var|let)\s+(\w+)/g)].map(m => m[1])).filter(Boolean)
      return { code: names.map(n => `export const ${n} = {}`).join('\n'), map: null }
    },
  }
}

export default defineConfig(({ mode }) => {
  const standalone = mode === 'standalone'
  const seed = process.env.TRIP_SEED ?? 'private/trip.json'
  if (standalone && !existsSync(seed)) throw new Error(`Standalone build needs ${seed}`)
  return {
    base: './',
    plugins: [slimSimulator(), react(), tailwind(), standalone ? viteSingleFile() : pages()],
    resolve: { alias: { '#seed': resolve(standalone ? seed : 'src/data/no-seed.json') } },
    build: standalone ? { outDir: 'dist-standalone', assetsInlineLimit: 1e8 } : { outDir: 'dist', chunkSizeWarningLimit: 3200 },
    test: { include: ['tests/**/*.test.ts', 'private/**/*.test.ts'], testTimeout: 30000 },
  }
})
