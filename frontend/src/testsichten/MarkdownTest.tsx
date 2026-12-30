/** @file MarkdownTest.tsx
 * @brief Live-Vorschau für formatierte KI-Antworten.
 */
import { useState } from 'react'
import { Markdown } from '../bausteine/Markdown.tsx'

const beispiel = `## Wochenplan
**Marketing** · Neue Kampagne

- Entwurf erstellen
- Freigabe einholen

| Tag | Kanal |
| --- | --- |
| Montag | Instagram |
| Freitag | LinkedIn |`

/** @brief Vergleicht Eingabe und Darstellung. @return Markdown-Test */
export default function MarkdownTest() {
  const [text, setText] = useState(beispiel)
  return <>
    <h2>Markdown · Text formatieren</h2>
    <p>Schreibe **fett**, beginne eine Überschrift mit ## oder eine Liste mit einem Bindestrich.</p>
    <div className="testspalten">
      <label>Markdown eingeben<textarea rows={13} value={text} onChange={e => setText(e.target.value)} /></label>
      <Markdown text={text} />
    </div>
    <div className="actions"><button className="button quiet" onClick={() => setText(beispiel)}>Beispiel laden</button></div>
  </>
}
