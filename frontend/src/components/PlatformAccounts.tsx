/** @file PlatformAccounts.tsx
 * @brief Kontoverwaltung und Hilfen für weitere Plattformen.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Connections } from './Connections.tsx'
import { PlattformKonto } from './PlattformKonto.tsx'
import { PlattformHilfe } from './PlattformHilfe.tsx'
import { type Platform, PlatformLogo } from './PlatformLogo.tsx'
import {
  type Platforms, connectTelegram, disconnectPlatform, fetchPlatforms, startPlatformLogin,
} from '../api.ts'

const names = {
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  google: 'Google Unternehmensprofil',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  threads: 'Threads',
  telegram: 'Telegram',
} satisfies Record<Exclude<Platform, 'instagram' | 'whatsapp'>, string>

const beschreibungen = {
  facebook: 'Melde dich bei Facebook mit dem Konto an, mit dem du die Seiten deiner Firma verwaltest. Wähle bei Meta aus, welche Seiten du für LAPS freigibst.',
  linkedin: 'Du verbindest dein persönliches LinkedIn-Profil. LAPS zeigt deinen Profilnamen an. Eine Unternehmensseite lässt sich hier noch nicht verbinden.',
  google: 'Melde dich mit dem Google-Konto an, mit dem du die Unternehmensprofile deiner Firma verwaltest. LAPS übernimmt die Profilkonten. Einzelne Standorte kannst du hier noch nicht auswählen.',
  tiktok: 'Melde dich bei TikTok mit dem Konto deiner Firma an. Nach deiner Freigabe zeigt LAPS den Anzeigenamen des verbundenen Profils an.',
  youtube: 'Melde dich mit dem Google-Konto an, das deinen YouTube-Kanal verwaltet. LAPS liest den Kanalnamen aus. Die Verbindung erlaubt keine Video-Uploads.',
  threads: 'Melde dich mit dem Threads-Profil deiner Firma an. Nach deiner Freigabe zeigt LAPS den Benutzernamen des verbundenen Profils an.',
  telegram: 'Du brauchst einen Telegram-Bot mit dem Recht, in deinem Kanal Beiträge zu veröffentlichen. Gib den Bot-Token und den Kanalnamen oder die Kanal-ID ein. LAPS prüft die Berechtigung vor dem Verbinden.',
} satisfies Record<keyof typeof names, string>

/**
 * @brief Zeigt die verfügbaren Kontoverbindungen und die manuelle WhatsApp-Freigabe.
 * @return Liste der Plattformen mit einzeln aufklappbaren Erklärungen.
 */
export function PlatformAccounts() {
  const [hilfe, setzeHilfe] = useState<Platform | null>(null)

  /**
   * @brief Öffnet jeweils nur eine Erklärung innerhalb der Liste.
   * @param plattform Kennung für die Zuordnung zum Hilfetext.
   * @param name Anzeigename der Plattform.
   * @return Hilfeknopf für die gewählte Plattform.
   */
  function hilfeknopf(plattform: Platform, name: string) {
    return (
      <PlattformHilfe
        name={name}
        ziel={plattform + '-hilfe'}
        offen={hilfe === plattform}
        umschalten={() => setzeHilfe(hilfe === plattform ? null : plattform)}
      />
    )
  }
  const [data, setData] = useState<Platforms>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [telegram, setTelegram] = useState(false)

  async function run(action?: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action?.()
      setData(await fetchPlatforms())
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    let active = true
    fetchPlatforms().then(
      result => { if (active) setData(result) },
      (reason: Error) => { if (active) setError(reason.message) },
    )
    return () => { active = false }
  }, [])

  async function connect(platform: string) {
    if (platform === 'telegram') {
      setTelegram(!telegram)
      return
    }
    setBusy(true)
    setError('')
    try {
      const { url, state } = await startPlatformLogin(platform)
      sessionStorage.setItem('platform-login:' + platform, state)
      window.location.assign(url)
    } catch (reason) {
      setError((reason as Error).message)
      setBusy(false)
    }
  }

  return (
    <section className="platform-accounts">
      <h2>Plattformen</h2>
      <p>Die Verbindung gilt für die ganze Firma. Beiträge lassen sich bisher nur über Instagram automatisch veröffentlichen.</p>
      <Connections />
      {error && (
        <div>
          <p role="alert">{error}</p>
          <button className="button quiet" onClick={() => void run()}>Erneut laden</button>
        </div>
      )}
      {!data && !error && <p role="status">Konten werden geladen …</p>}
      {data && (Object.keys(names) as (keyof typeof names)[]).map(platform => {
        const name = names[platform]
        const available = data.available.includes(platform)
        const accounts = data.accounts.filter(account => account.platform === platform)
        const abbrechen = platform === 'telegram' && telegram
        const beschriftung = accounts.length ? 'Weiteres Konto verbinden' : 'Verbinden'
        return (
          <article key={platform}>
            <header>
              <div className="platform-name">
                <PlatformLogo platform={platform} />
                <div>
                  <div className="plattform-titel">
                    <h3>{name}</h3>
                    {hilfeknopf(platform, name)}
                  </div>
                  {!available && <small id={platform + '-setup'}>Noch nicht eingerichtet</small>}
                </div>
              </div>
              <button
                className="button platform-connect"
                disabled={!available || busy}
                aria-label={abbrechen ? 'Abbrechen' : accounts.length ? beschriftung + ' · ' + name : 'Mit ' + name + ' verbinden'}
                aria-describedby={available ? undefined : platform + '-setup'}
                onClick={() => void connect(platform)}
              >
                {abbrechen ? 'Abbrechen' : beschriftung}
              </button>
            </header>
            <p id={platform + '-hilfe'} hidden={hilfe !== platform}>{beschreibungen[platform]}</p>
            {platform === 'telegram' && available && telegram && (
              <form onSubmit={event => {
                event.preventDefault()
                const fields = new FormData(event.currentTarget)
                void run(async () => {
                  await connectTelegram(String(fields.get('bot')).trim(), String(fields.get('channel')).trim())
                  setTelegram(false)
                })
              }}>
                <label>Bot-Token<input name="bot" type="password" autoComplete="off" required /></label>
                <label>Kanalname oder Kanal-ID<input name="channel" placeholder="@meinKanal" required /></label>
                <button className="button" disabled={busy}>Kanal prüfen und verbinden</button>
              </form>
            )}
            {accounts.map(account => (
              <PlattformKonto key={account.id} plattform={platform} kennung={account.id}
                name={account.account_name} gesperrt={busy}
                abgelaufen={!!account.expires_at && Date.parse(account.expires_at) <= Date.now()}
                trennen={() => {
                    if (window.confirm(`„${account.account_name}“ für die ganze Firma aus LAPS entfernen? Die Berechtigung beim Anbieter bleibt bestehen.`)) {
                      void run(() => disconnectPlatform(account.id))
                    }
                }} />
            ))}
          </article>
        )
      })}
      <article>
        <header>
          <div className="platform-name">
            <PlatformLogo platform="whatsapp" />
            <div className="plattform-titel">
              <h3>WhatsApp-Status (manuell)</h3>
              {hilfeknopf('whatsapp', 'WhatsApp-Status')}
            </div>
          </div>
          <Link className="button quiet platform-connect" to="/araz/whatsapp">Status vorbereiten</Link>
        </header>
        <p id="whatsapp-hilfe" hidden={hilfe !== 'whatsapp'}>
          Bereite Text, Bild oder Video in LAPS vor. Öffne den Beitrag auf deinem Handy und
          wähle in WhatsApp „Mein Status“. Du bestätigst jede Veröffentlichung selbst.
          Dein WhatsApp-Konto musst du dafür nicht mit LAPS verbinden.</p>
      </article>
    </section>
  )
}
