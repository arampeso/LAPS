import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { deleteKey, fetchKeys, type Provider, PROVIDERS, saveKey } from '../api.ts'

export function ApiKeys() {
  const [stored, setStored] = useState<Provider[]>()
  const [error, setError] = useState('')

  const load = useCallback(() => {
    fetchKeys().then(setStored, (reason: Error) => setError(reason.message))
  }, [])

  useEffect(load, [load])

  return (
    <section className="agent-form">
      <h2>API-Keys</h2>
      <p>
        Die Keys gelten für alle KI-Mitarbeiter deiner Firma. Sie werden verschlüsselt gespeichert
        und nicht mehr angezeigt. Fragen, Verlauf und passende Textstellen aus euren Dateien gehen
        an den Anbieter, den du beim jeweiligen KI-Mitarbeiter wählst.
      </p>
      {error && (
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
      {stored &&
        (Object.keys(PROVIDERS) as Provider[]).map((provider) => (
          <KeyForm
            key={provider}
            provider={provider}
            isStored={stored.includes(provider)}
            onChange={(isStored) =>
              setStored((current = []) => [
                ...current.filter((name) => name !== provider),
                ...(isStored ? [provider] : []),
              ])
            }
          />
        ))}
    </section>
  )
}

interface KeyFormProps {
  provider: Provider
  isStored: boolean
  onChange: (isStored: boolean) => void
}

function KeyForm({ provider, isStored, onChange }: KeyFormProps) {
  const [apiKey, setApiKey] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const label = PROVIDERS[provider]

  async function run(action: () => Promise<void>, success: string, nowStored: boolean) {
    setError('')
    setNotice('')
    setPending(true)
    try {
      await action()
      setApiKey('')
      setNotice(success)
      onChange(nowStored)
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void run(() => saveKey(provider, apiKey), 'Geprüft und gespeichert.', true)
  }

  function handleDelete() {
    const question = `API-Key für ${label} entfernen? KI-Mitarbeiter mit diesem Anbieter können dann nicht mehr antworten.`
    if (!window.confirm(question)) return
    void run(() => deleteKey(provider), 'Entfernt.', false)
  }

  return (
    <form className="key-form" aria-label={label} onSubmit={handleSubmit}>
      <label htmlFor={`key-${provider}`}>{label}</label>
      <input
        id={`key-${provider}`}
        type="password"
        autoComplete="new-password"
        maxLength={500}
        required
        value={apiKey}
        disabled={pending}
        placeholder={isStored ? 'Gespeichert' : 'API-Key eintragen'}
        onChange={(event) => setApiKey(event.target.value.trim())}
      />
      <div className="actions">
        <button className="button" disabled={pending || !apiKey}>
          {isStored ? 'Ersetzen' : 'Speichern'}
        </button>
        {isStored && (
          <button type="button" className="button quiet" disabled={pending} onClick={handleDelete}>
            Entfernen
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
    </form>
  )
}
