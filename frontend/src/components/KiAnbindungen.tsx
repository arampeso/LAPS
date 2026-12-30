/** @file KiAnbindungen.tsx
 * @brief Firmenzugänge testen und das Chatmodell auswählen.
 */
import { useEffect, useState } from 'react'
import { aendereKi, ladeKi, type KiAktion, type KiAnbieter, type KiAuswahl } from '../api.ts'

const hinweise: Record<string, { text: string, adresse: string }> = {
  mistral: {
    text: 'Nutze einen eigenen Schlüssel für die Abrechnung über deine Firma.',
    adresse: 'https://console.mistral.ai/api-keys/',
  },
  openai: {
    text: 'Erstelle einen Projektschlüssel. Ein ChatGPT-Abo allein genügt nicht.',
    adresse: 'https://platform.openai.com/api-keys',
  },
  gemini: {
    text: 'Gemini 3.1 Flash-Lite bietet im kostenlosen Tarif ein begrenztes Gratis-Kontingent. Prüfe deinen Tarif vor dem Test.',
    adresse: 'https://aistudio.google.com/apikey',
  },
  claude: {
    text: 'Erstelle einen Schlüssel für deinen Arbeitsbereich bei Anthropic.',
    adresse: 'https://platform.claude.com/settings/keys',
  },
}

interface Eigenschaften {
  dienst: KiAnbieter
  aktiv: boolean
  standard: boolean
  wartet: boolean
  ausfuehren: (aktion: KiAktion, id: string, modell?: string, schluessel?: string) => Promise<void>
}

/**
 * @brief Hält Eingaben pro Anbieter getrennt und nur im geöffneten Reiter.
 * @param eigenschaften Anbieter, Status und Aktionen
 * @return Aufklappbare Verbindung
 */
function Zugang({ dienst, aktiv, standard, wartet, ausfuehren }: Eigenschaften) {
  const { id, name, modelle, verbunden } = dienst
  const [modell, setModell] = useState(verbunden ?? modelle[0])
  const [schluessel, setSchluessel] = useState('')
  const [meldung, setMeldung] = useState('')
  const [fehler, setFehler] = useState('')
  const geaendert = modell !== verbunden || !!schluessel.trim()
  const bereit = !wartet && (!!verbunden || !!schluessel.trim())

  /** @brief Bestätigt firmenweite Änderungen. @param aktion Gewählte Schaltfläche */
  async function senden(aktion: KiAktion) {
    if (aktion === 'trennen' && !window.confirm(
      name + ' für die ganze Firma trennen?' + (standard ? ' Der Chat nutzt dann den LAPS-Standard.' : ''),
    )) return
    if (aktion === 'standard' && !window.confirm('Alle Firmenchats künftig über ' + name + ' führen?')) return
    if (aktion === 'verbinden' && verbunden && !window.confirm('Verbindung für die ganze Firma ersetzen?')) return
    setFehler('')
    setMeldung('Bitte warten …')
    try {
      if (aktion === 'testen' || aktion === 'verbinden') {
        await ausfuehren(aktion, id, modell, schluessel.trim())
      } else {
        await ausfuehren(aktion, id)
      }
      if (aktion !== 'testen') setSchluessel('')
      setMeldung({
        testen: 'Test erfolgreich. Die Einstellungen wurden nicht geändert.',
        verbinden: 'Verbindung gespeichert.',
        standard: 'Chat-Standard geändert.',
        trennen: 'Verbindung getrennt.',
      }[aktion])
    } catch (grund) {
      setMeldung('')
      setFehler((grund as Error).message)
    }
  }

  return (
    <details>
      <summary>
        <span className={'ki-symbol ' + id} aria-hidden="true">{name[0]}</span>
        <span>
          <strong>{name}</strong>
          <small>{standard ? 'Chat-Standard' : verbunden ? 'Verbunden' : 'Nicht verbunden'}
            {verbunden && ' · ' + verbunden}
          </small>
        </span>
      </summary>
      <p>{hinweise[id].text}{' '}
        <a href={hinweise[id].adresse} target="_blank" rel="noreferrer">API-Schlüssel erstellen</a>
      </p>
      <label>Modell
        <select value={modell} disabled={wartet} onChange={ereignis => {
          setModell(ereignis.target.value)
          setMeldung('')
          setFehler('')
        }}>
          {modelle.map(wert => <option key={wert}>{wert}</option>)}
        </select>
      </label>
      <label>API-Schlüssel
        <input type="password" autoComplete="new-password" value={schluessel} disabled={wartet}
          placeholder={verbunden ? 'Leer lassen, um den gespeicherten Schlüssel zu nutzen' : 'Schlüssel eingeben'}
          onChange={ereignis => {
            setSchluessel(ereignis.target.value)
            setMeldung('')
            setFehler('')
          }} />
      </label>
      <div className="actions">
        <button className="button quiet" disabled={!bereit} onClick={() => void senden('testen')}>Testen</button>
        <button className="button" disabled={!aktiv || !bereit || !geaendert} onClick={() => void senden('verbinden')}>
          {verbunden ? 'Änderungen speichern' : 'Verbinden'}
        </button>
        {verbunden && !standard && (
          <button className="button" disabled={wartet || geaendert} onClick={() => void senden('standard')}>
            Als Chat-Standard nutzen
          </button>
        )}
        {verbunden && (
          <button className="button quiet" disabled={wartet} onClick={() => void senden('trennen')}>Trennen</button>
        )}
      </div>
      {meldung && <p role="status">{meldung}</p>}
      {fehler && <p role="alert">{fehler}</p>}
    </details>
  )
}

/** @brief Lädt die Einstellungen der Firma. @return Anbieter und aktueller Chat-Standard */
export function KiAnbindungen() {
  const [daten, setDaten] = useState<KiAuswahl>()
  const [fehler, setFehler] = useState('')
  const [wartet, setWartet] = useState(false)
  const [versuch, setVersuch] = useState(0)

  useEffect(() => {
    let aktuell = true
    ladeKi().then(
      auswahl => { if (aktuell) setDaten(auswahl) },
      (grund: Error) => { if (aktuell) setFehler(grund.message) },
    )
    return () => { aktuell = false }
  }, [versuch])

  /**
   * @brief Sperrt parallele Änderungen und aktualisiert nach dem Speichern die Übersicht.
   * @param eingaben Auftrag an die Schnittstelle
   * @throws Error Bei abgelehnter Änderung
   */
  async function ausfuehren(...eingaben: Parameters<typeof aendereKi>) {
    setWartet(true)
    try {
      await aendereKi(...eingaben)
      if (eingaben[0] !== 'testen') {
        setDaten(await ladeKi().catch((grund: Error) => {
          setFehler(grund.message)
          return undefined
        }))
      }
    } finally {
      setWartet(false)
    }
  }

  if (fehler) return <div>
    <p role="alert">{fehler}</p>
    <button className="button quiet" onClick={() => {
      setFehler('')
      setVersuch(versuch + 1)
    }}>Erneut laden</button>
  </div>
  if (!daten) return <p>KI-Anbindungen werden geladen …</p>
  const auswahl = daten.anbieter.find(dienst => dienst.id === daten.standard)
  return (
    <section className="ki-auswahl">
      <h2>KI-Anbindungen</h2>
      <strong>Chat-Standard · {auswahl ? auswahl.name + ' · ' + auswahl.verbunden : 'LAPS (Mistral)'}</strong>
      <p>Der Chat-Anbieter erhält Fragen, Verlauf und passende Inhalte aus dem Firmenwissen.
        Die Auswahl gilt für die ganze Firma. Die Wissenssuche bleibt unverändert.</p>
      {auswahl && <button className="button quiet" disabled={wartet} onClick={() => {
        if (window.confirm('Für die ganze Firma zum LAPS-Standard zurückkehren?')) {
          void ausfuehren('standard', '').catch((grund: Error) => setFehler(grund.message))
        }
      }}>LAPS-Standard verwenden</button>}
      <p>Testen und Speichern senden jeweils eine kurze Testfrage ohne Firmendaten.
        Dafür können Kosten entstehen.</p>
      {!daten.aktiv && <p role="status">Du kannst Schlüssel testen. Zum Speichern muss der Betreiber
        die KI-Anbindungen auf dem Server freischalten.</p>}
      {daten.anbieter.map(dienst => (
        <Zugang key={dienst.id} dienst={dienst} aktiv={daten.aktiv}
          standard={dienst.id === daten.standard} wartet={wartet} ausfuehren={ausfuehren} />
      ))}
    </section>
  )
}
