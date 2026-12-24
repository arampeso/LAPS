import { type FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  type Agent,
  type AgentDetails,
  fetchKeys,
  fetchModels,
  type Provider,
  PROVIDERS,
} from '../api.ts'

interface Props {
  agent?: Agent
  submitLabel: string
  onSubmit: (details: AgentDetails) => Promise<void>
}

export function AgentForm({ agent, submitLabel, onSubmit }: Props) {
  const [keys, setKeys] = useState<Provider[]>()
  const [provider, setProvider] = useState<Provider | ''>(agent?.provider ?? '')
  const [model, setModel] = useState(agent?.model ?? '')
  // Remembers the provider, so a late answer never shows up under another one.
  const [loaded, setLoaded] = useState<{ provider: Provider; models: string[] }>()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    fetchKeys().then(setKeys, (reason: Error) => setError(reason.message))
  }, [])

  const hasKey = provider !== '' && keys?.includes(provider)
  useEffect(() => {
    if (!provider || !hasKey) return
    let current = true
    fetchModels(provider).then(
      (models) => current && setLoaded({ provider, models }),
      (reason: Error) => current && setError(reason.message),
    )
    return () => {
      current = false
    }
  }, [provider, hasKey])

  const models = loaded && loaded.provider === provider ? loaded.models : []
  // The chosen model stays selectable, even if the list is missing or no longer has it.
  const choices = !model || models.includes(model) ? models : [model, ...models]
  const providers = (Object.keys(PROVIDERS) as Provider[]).filter(
    (name) => keys?.includes(name) || name === provider,
  )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    setSaved(false)
    setPending(true)
    try {
      await onSubmit({
        name: String(form.get('name')),
        role: String(form.get('role')),
        instructions: String(form.get('instructions')),
        provider: provider || null,
        model: provider ? model : null,
      })
      setSaved(true)
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="agent-form" onSubmit={handleSubmit} onChange={() => setSaved(false)}>
      <div>
        <label htmlFor="name">Name</label>
        <input id="name" name="name" required maxLength={60} defaultValue={agent?.name} />
      </div>
      <div>
        <label htmlFor="role">Aufgabe</label>
        <input
          id="role"
          name="role"
          maxLength={100}
          placeholder="Zum Beispiel Vertrieb"
          defaultValue={agent?.role}
        />
      </div>
      <div>
        <label htmlFor="instructions">Anweisungen</label>
        <textarea
          id="instructions"
          name="instructions"
          rows={6}
          maxLength={4000}
          placeholder="Zum Beispiel: Hilf beim Schreiben von Angeboten. Sprich Kunden mit Sie an."
          defaultValue={agent?.instructions}
        />
      </div>
      <div>
        <label htmlFor="provider">Anbieter</label>
        <select
          id="provider"
          value={provider}
          onChange={(event) => {
            setProvider(event.target.value as Provider | '')
            setModel('')
            setError('')
          }}
        >
          <option value="">Noch nicht wählen</option>
          {providers.map((name) => (
            <option key={name} value={name}>
              {PROVIDERS[name]}
            </option>
          ))}
        </select>
        <p>
          Zur Auswahl stehen Anbieter, für die in den <Link to="/einstellungen">Einstellungen</Link>{' '}
          ein API-Key hinterlegt ist.
        </p>
      </div>
      {provider && (
        <div>
          <label htmlFor="model">Modell</label>
          <select
            id="model"
            required
            value={model}
            onChange={(event) => setModel(event.target.value)}
          >
            <option value="">{choices.length ? 'Bitte wählen' : 'Modelle werden geladen …'}</option>
            {choices.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="button" disabled={pending}>
          {submitLabel}
        </button>
      </div>
      <p role="status">{saved && 'Gespeichert.'}</p>
    </form>
  )
}
