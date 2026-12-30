/** @file texterkennung.ts
 * @brief Liest deutsche Texte aus Bildern direkt im Browser.
 */
import { createWorker, OEM } from 'tesseract.js'

/** @brief Lädt nur lokale Programmdaten und beendet die Erkennung nach dem Lesen.
 * @param bild Eingabebild
 * @param fortschritt Rückmeldung in Prozent
 * @return Erkannter Text
 * @throws Error Wenn der Start oder die Verarbeitung fehlschlägt
 */
export async function erkenneText(bild: File, fortschritt: (wert: number) => void) {
  const pfad = location.origin + '/texterkennung'
  const helfer = await createWorker('deu', OEM.LSTM_ONLY, {
    workerPath: pfad + '/worker.min.js', workerBlobURL: false,
    corePath: pfad + '/tesseract-core-lstm.wasm.js', langPath: pfad,
    logger: meldung => {
      if (meldung.status === 'recognizing text') fortschritt(Math.round(meldung.progress * 100))
    },
  })
  try {
    const ergebnis = await helfer.recognize(bild)
    return ergebnis.data.text.trim()
  } finally {
    await helfer.terminate()
  }
}
