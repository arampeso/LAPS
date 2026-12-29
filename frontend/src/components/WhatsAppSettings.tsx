interface Props {
  includeText: boolean
  onChange: (value: boolean) => void
}

export function WhatsAppSettings({ includeText, onChange }: Props) {
  return (
    <section className="whatsapp-panel">
      <h2>WhatsApp-Status einrichten</h2>
      <p>
        {import.meta.env.DEV && 'Gib unten Text ein oder wähle ein Bild oder Video, um einen QR-Code für dein Handy zu erstellen. '}
        Eine Kontoverknüpfung ist für das manuelle Teilen nicht nötig.
      </p>
      <label>
        <input type="checkbox" checked={includeText} onChange={e => onChange(e.target.checked)} />
        {' '}Text zusammen mit Bild oder Video teilen
      </label>
      <small>Diese Einstellung gilt für diesen Browser. Falls WhatsApp den Text weglässt, kopiere ihn vorher.</small>
      <p>{typeof navigator.share === 'function'
        ? 'Das Teilen-Menü ist verfügbar. Wähle dort WhatsApp und dann „Mein Status“. Prüfe den Beitrag und bestätige ihn in WhatsApp.'
        : 'Dieser Browser bietet kein Teilen-Menü an. Kopiere den Text und übertrage die Datei auf dein Handy. Öffne dort WhatsApp und erstelle einen Status.'}</p>
    </section>
  )
}
