import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { type Company, fetchCompany, saveCompany } from '../api.ts'

interface Field {
  name: keyof Company
  label: string
  maxLength: number
  type?: 'email' | 'tel'
  rows?: number
  required?: boolean
}

// The limits match the backend and the database.
const FIELDS: Field[] = [
  { name: 'name', label: 'Firmenname', maxLength: 200, required: true },
  { name: 'industry', label: 'Branche', maxLength: 200 },
  { name: 'description', label: 'Kurzbeschreibung', maxLength: 2000, rows: 5 },
  { name: 'address', label: 'Adresse', maxLength: 500, rows: 3 },
  { name: 'website', label: 'Webseite', maxLength: 200 },
  { name: 'email', label: 'E-Mail-Adresse', maxLength: 200, type: 'email' },
  { name: 'phone', label: 'Telefon', maxLength: 200, type: 'tel' },
]

export function CompanyForm({ onSaved }: { onSaved: () => void }) {
  const [company, setCompany] = useState<Company>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState(false)

  const load = useCallback(() => {
    fetchCompany().then(setCompany, (reason: Error) => setError(reason.message))
  }, [])

  useEffect(load, [load])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    setSaved(false)
    setPending(true)
    try {
      await saveCompany(Object.fromEntries(form) as unknown as Company)
      setSaved(true)
      onSaved()
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="company-form-section">
      <h2>Firma</h2>
      {!company && error && (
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
      {company && (
        <form className="company-form" onSubmit={handleSubmit} onChange={() => setSaved(false)}>
          {FIELDS.map(({ name, label, rows, type, ...limits }) => (
            <div key={name}>
              <label htmlFor={name}>{label}</label>
              {rows ? (
                <textarea id={name} name={name} rows={rows} defaultValue={company[name]} {...limits} />
              ) : (
                <input id={name} name={name} type={type} defaultValue={company[name]} {...limits} />
              )}
            </div>
          ))}
          {error && <p role="alert">{error}</p>}
          <button className="button" disabled={pending}>
            {pending ? 'Wird gespeichert …' : 'Speichern'}
          </button>
          <p role="status">{saved && 'Gespeichert.'}</p>
        </form>
      )}
    </section>
  )
}
