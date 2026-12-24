import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { deleteMetaApp, fetchMetaApp, metaRedirect, saveMetaApp } from '../api.ts'

/** The app at Meta belongs to the company, so all agents share it. */
export function MetaAppForm({ onSaved }: { onSaved?: () => void }) {
  const [stored, setStored] = useState<boolean>()
  const [appId, setAppId] = useState('')
  const [secret, setSecret] = useState('')
  const [configId, setConfigId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)

  const load = useCallback(() => {
    fetchMetaApp().then(
      (app) => {
        setAppId(app?.app_id ?? '')
        setConfigId(app?.config_id ?? '')
        setStored(app !== null)
      },
      (reason: Error) => setError(reason.message),
    )
  }, [])

  useEffect(load, [load])

  async function run(action: () => Promise<void>, success: string, nowStored: boolean) {
    setError('')
    setNotice('')
    setPending(true)
    try {
      await action()
      setSecret('')
      setStored(nowStored)
      setNotice(success)
      return true
    } catch (reason) {
      setError((reason as Error).message)
      return false
    } finally {
      setPending(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const app = { app_id: appId, config_id: configId }
    if (await run(() => saveMetaApp(app, secret), 'Geprüft und gespeichert.', true)) onSaved?.()
  }

  async function handleDelete() {
    const question =
      'Meta-App entfernen? Neue Konten lassen sich dann nicht mehr verbinden. Verbundene Konten bleiben.'
    if (!window.confirm(question)) return
    if (await run(deleteMetaApp, 'Entfernt.', false)) {
      setAppId('')
      setConfigId('')
    }
  }

  return (
    <section className="agent-form">
      <h2>Facebook und Instagram einrichten</h2>
      <p>
        Meta verlangt dafür einmalig eine eigene App deiner Firma. Sie gilt für alle KI-Mitarbeiter.
      </p>
      <ol className="steps">
        <li>
          Lege auf{' '}
          <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">
            developers.facebook.com/apps
          </a>{' '}
          eine App mit Facebook Login, Pages API und Instagram API an.
        </li>
        <li>
          Trage bei Facebook Login diese Adresse als gültige Weiterleitung ein:{' '}
          <code>{metaRedirect()}</code>
        </li>
        <li>Kopiere App-ID und App-Geheimcode aus den allgemeinen Einstellungen der App hierher.</li>
        <li>
          Schalte die App bei Meta auf „Live“. Vorher sehen nur Personen mit einer Rolle in der App
          die Beiträge.
        </li>
      </ol>
      {stored === undefined && error && (
        <div>
          <p role="alert">{error}</p>
          <button
            className="button quiet"
            onClick={() => {
              setError('')
              load()
            }}
          >
            Erneut versuchen
          </button>
        </div>
      )}
      {stored !== undefined && (
        <form className="key-form" aria-label="Meta-App" onSubmit={handleSubmit}>
          <label htmlFor="meta-app-id">App-ID</label>
          <input
            id="meta-app-id"
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]{5,30}"
            title="Die App-ID besteht nur aus Ziffern."
            required
            value={appId}
            disabled={pending}
            onChange={(event) => setAppId(event.target.value.trim())}
          />
          <label htmlFor="meta-secret">App-Geheimcode</label>
          <input
            id="meta-secret"
            type="password"
            autoComplete="new-password"
            maxLength={200}
            required
            value={secret}
            disabled={pending}
            placeholder={stored ? 'Gespeichert' : ''}
            onChange={(event) => setSecret(event.target.value.trim())}
          />
          <label htmlFor="meta-config">
            Konfigurations-ID (nur bei „Facebook Login for Business“)
          </label>
          <input
            id="meta-config"
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]{0,30}"
            title="Die Konfigurations-ID besteht nur aus Ziffern."
            value={configId}
            disabled={pending}
            onChange={(event) => setConfigId(event.target.value.trim())}
          />
          <div className="actions">
            <button className="button" disabled={pending || !appId || !secret}>
              {stored ? 'Ersetzen' : 'Speichern'}
            </button>
            {stored && (
              <button
                type="button"
                className="button quiet"
                disabled={pending}
                onClick={handleDelete}
              >
                Entfernen
              </button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          <p role="status">{notice}</p>
        </form>
      )}
    </section>
  )
}
