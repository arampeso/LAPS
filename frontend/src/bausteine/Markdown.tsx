/** @file Markdown.tsx
 * @brief Stellt formatierten Text ohne eingebettete Webseiten oder externe Bilder dar.
 */
import MarkdownIt from 'markdown-it'

const parser = new MarkdownIt({ html: false, breaks: true }).disable(['image', 'autolink'])
parser.validateLink = adresse => /^https?:\/\//i.test(adresse)

/** @brief Rendert Markdown mit deaktiviertem HTML.
 * @param eingabe Quelltext
 * @return Formatierte Vorschau
 */
export function Markdown({ text }: { text: string }) {
  return <article className="markdown-vorschau" dangerouslySetInnerHTML={{ __html: parser.render(text) }} />
}
