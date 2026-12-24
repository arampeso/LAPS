import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { deleteAgent, fetchAgent, fetchModels, type Provider, saveAgent } from '../api.ts'

const PROVIDERS: Record<Provider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic (Claude)',
  google: 'Google (Gemini)',
  mistral: 'Mistral',
}

export function AgentForm() {
  // undefined: still loading, null: no key stored
  const [storedProvider, setStoredProvider] = useState<Provider | null>()
  const [provider, setProvider] = useState<Provider>('openai')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('')
  const [models, setModels] = useState<string[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)

  const load = useCallback(() => {
    fetchAgent().then(
      (agent) => {
        setStoredProvider(agent?.provider ?? null)
        if (!agent) return
        setProvider(agent.provider)
        setModel(agent.model)
        setModels([agent.model])
      },
      (reason: Error) => setError(reason.message),
    )
  }, [])

  useEffect(load, [load])

  async function run(action: () => Promise<void>) {
    setError('')
    setNotice('')
    setPending(true)
    try {
      await action()
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  const hasStoredKey = storedProvider === provider
  const hasKey = hasStoredKey || apiKey !== ''

  function handleProviderChange(next: Provider) {
    setProvider(next)
    setApiKey('')
    setModel('')
    setModels([])
    setNotice('')
  }

  function loadModels() {
    return run(async () => {
      const names = await fetchModels(provider, apiKey)
      setModels(names)
      setModel((current) => (names.includes(current) ? current : ''))
      setNotice('Der API-Key funktioniert. Wähle jetzt ein Modell und speichere.')
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Enter in the key field leads to the next step instead of an incomplete save.
    if (!model) {
      if (hasKey) void loadModels()
      return
    }
    void run(async () => {
      const saved = await saveAgent({ provider, model }, apiKey)
      setStoredProvider(saved.provider)
      setApiKey('')
      setNotice('Gespeichert. Du kannst jetzt mit Nova chatten.')
    })
  }

  function handleDelete() {
    void run(async () => {
      await deleteAgent()
      setStoredProvider(null)
      setApiKey('')
      setModel('')
      setModels([])
      setNotice('Der API-Key wurde entfernt.')
    })
  }

  return (
    <form className="agent-form" onSubmit={handleSubmit}>
      <h2>KI-Agent Nova</h2>
      {storedProvider === undefined ? (
        error && (
          <button
            type="button"
            className="button quiet"
            onClick={() => {
              setError('')
              load()
            }}
          >
            Erneut versuchen
          </button>
        )
      ) : (
        <>
          <div>
            <label htmlFor="provider">Anbieter</label>
            <select
              id="provider"
              value={provider}
              disabled={pending}
              onChange={(event) => handleProviderChange(event.target.value as Provider)}
            >
              {Object.entries(PROVIDERS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="api-key">API-Key</label>
            <input
              id="api-key"
              type="password"
              autoComplete="new-password"
              maxLength={500}
              value={apiKey}
              disabled={pending}
              placeholder={hasStoredKey ? 'Gespeichert. Zum Ersetzen neuen Key eintragen' : ''}
              onChange={(event) => setApiKey(event.target.value.trim())}
            />
            <p>
              Der Key gilt für deine ganze Firma. Er wird verschlüsselt gespeichert und nicht mehr
              angezeigt. Fragen, Verlauf und passende Textstellen aus euren Dateien gehen an diesen
              Anbieter.
            </p>
          </div>
          <div>
            <label htmlFor="model">Modell</label>
            <select
              id="model"
              value={model}
              disabled={pending || !models.length}
              onChange={(event) => setModel(event.target.value)}
            >
              <option value="">
                {models.length ? 'Bitte wählen' : 'Zuerst API-Key eintragen und Modelle laden'}
              </option>
              {models.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </div>
          <div className="actions">
            <button
              type="button"
              className="button quiet"
              disabled={pending || !hasKey}
              onClick={loadModels}
            >
              Modelle laden
            </button>
            <button className="button" disabled={pending || !hasKey || !model}>
              Speichern
            </button>
            {storedProvider && (
              <button
                type="button"
                className="button quiet"
                disabled={pending}
                onClick={handleDelete}
              >
                API-Key entfernen
              </button>
            )}
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
    </form>
  )
}
