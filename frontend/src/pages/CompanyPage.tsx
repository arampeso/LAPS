interface Field {
  name: string
  label: string
  type?: 'email' | 'tel'
  rows?: number
}

const FIELDS: Field[] = [
  { name: 'name', label: 'Firmenname' },
  { name: 'industry', label: 'Branche' },
  { name: 'description', label: 'Kurzbeschreibung', rows: 5 },
  { name: 'address', label: 'Adresse', rows: 3 },
  { name: 'website', label: 'Webseite' },
  { name: 'email', label: 'E-Mail-Adresse', type: 'email' },
  { name: 'phone', label: 'Telefon', type: 'tel' },
]

export function CompanyPage({ companyName }: { companyName: string }) {
  return (
    <>
      <h1>Unternehmen</h1>
      <p>Deine Eingaben werden noch nicht gespeichert.</p>
      <div className="company-form">
        {FIELDS.map(({ name, label, type, rows }) => {
          const defaultValue = name === 'name' ? companyName : ''
          return (
            <div key={name}>
              <label htmlFor={name}>{label}</label>
              {rows ? (
                <textarea id={name} rows={rows} defaultValue={defaultValue} />
              ) : (
                <input id={name} type={type} defaultValue={defaultValue} />
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
