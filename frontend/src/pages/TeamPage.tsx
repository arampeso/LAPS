export function TeamPage({ companyName }: { companyName: string }) {
  return (
    <>
      <h1>Team</h1>
      <section className="empty">
        <div className="chart" aria-hidden="true">
          <span className="company">{companyName}</span>
          <div className="seats">
            <span />
            <span />
            <span />
          </div>
        </div>
        <h2>Noch keine KI-Mitarbeiter</h2>
        <p>Hier siehst du später, wer in deiner Firma welche Aufgabe übernimmt.</p>
      </section>
    </>
  )
}
