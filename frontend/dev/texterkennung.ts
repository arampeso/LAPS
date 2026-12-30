/** @file texterkennung.ts
 * @brief Liefert die Texterkennung im Entwicklungsserver und im Build ohne fremde Server.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

/** @brief Ermittelt die Dateien auch bei verschachtelter npm-Installation.
 * @return Erweiterung für die lokale Auslieferung der Sprachdaten
 * @throws Error Wenn ein benötigtes Paket fehlt
 */
export function texterkennung(): Plugin {
  const paket = createRequire(import.meta.url)
  const kern = dirname(createRequire(paket.resolve('tesseract.js')).resolve('tesseract.js-core'))
  const sprache = dirname(paket.resolve('@tesseract.js-data/deu'))
  const dateien = new Map([
    ['worker.min.js', paket.resolve('tesseract.js/dist/worker.min.js')],
    ['tesseract-core-lstm.wasm.js', join(kern, 'tesseract-core-lstm.wasm.js')],
    ['deu.traineddata.gz', join(sprache, '4.0.0_best_int', 'deu.traineddata.gz')],
  ])
  return {
    name: 'laps-texterkennung',
    configureServer(server) {
      server.middlewares.use('/texterkennung', (anfrage, antwort, weiter) => {
        const name = anfrage.url?.slice(1) ?? ''
        const pfad = dateien.get(name)
        if (!pfad) return weiter()
        antwort.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/octet-stream')
        antwort.end(readFileSync(pfad))
      })
    },
    generateBundle() {
      for (const [name, pfad] of dateien) {
        this.emitFile({ type: 'asset', fileName: 'texterkennung/' + name, source: readFileSync(pfad) })
      }
    },
  }
}
