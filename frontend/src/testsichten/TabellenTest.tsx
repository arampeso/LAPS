/** @file TabellenTest.tsx
 * @brief Testet die Tabelle mit erfundenen Aufträgen.
 */
import { DatenTabelle } from '../bausteine/DatenTabelle.tsx'

const daten = ['Nordlicht', 'Bergblick', 'Sonnenhof', 'Lindenpark', 'Seewind', 'Hafenblick', 'Waldhaus'].map(
  (firma, nummer) => ({ firma, betrag: [490, 85, 1720, 315, 120, 965, 54][nummer], status: nummer % 2 ? 'Offen' : 'Bezahlt' }),
)
const spalten = [
  { accessorKey: 'firma', header: 'Firma' },
  { accessorKey: 'betrag', header: 'Betrag in €' },
  { accessorKey: 'status', header: 'Status' },
]

/** @brief Stellt Testdaten bereit. @return Beispiel für eine Auftragsliste */
export default function TabellenTest() {
  return <>
    <h2>Tabellen · Beispielaufträge</h2>
    <p>Klicke zum Sortieren auf einen Spaltentitel oder suche nach „Offen“.</p>
    <DatenTabelle daten={daten} spalten={spalten} />
  </>
}
