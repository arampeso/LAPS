/** @file qrCode.ts
 * @brief Erzeugt QR-Codes ohne externen Dienst.
 */
import QRCode from 'qrcode'

/** @brief Wandelt einen Text in eine PNG-Datenadresse um.
 * @param text Inhalt des Codes
 * @return Bild für Vorschau, Download oder Weiterverarbeitung
 * @throws Error Bei leerem oder zu langem Inhalt
 */
export async function erstelleQrCode(text: string) {
  if (!text.trim()) throw new Error('Bitte gib einen Text ein.')
  return QRCode.toDataURL(text, { width: 768, margin: 4, errorCorrectionLevel: 'M' })
}
