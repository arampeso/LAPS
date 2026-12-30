/** @file DatenTabelle.tsx
 * @brief Durchsuchbare und sortierbare Tabelle für beliebige Datensätze.
 */
import {
  type ColumnDef, flexRender, getCoreRowModel, getFilteredRowModel,
  getPaginationRowModel, getSortedRowModel, useReactTable,
} from '@tanstack/react-table'

/** @brief Zeigt Werte seitenweise an und lässt die Originaldaten unverändert.
 * @param eingabe Daten und Spalten mit Beschriftungen
 * @return Tabelle mit Suche, Sortierung und Seitenwechsel
 */
export function DatenTabelle<T>({ daten, spalten }: { daten: T[], spalten: ColumnDef<T>[] }) {
  'use no memo'
  // TanStack v8 liefert veränderliche Funktionen. Nur in dieser nicht memoisierten Ansicht nutzen.
  // oxlint-disable-next-line react/incompatible-library
  const tabelle = useReactTable({
    data: daten, columns: spalten,
    initialState: { pagination: { pageIndex: 0, pageSize: 5 } },
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
  })
  const zeilen = tabelle.getRowModel().rows
  return <>
    <label>Tabelle durchsuchen<input type="search" onChange={e => tabelle.setGlobalFilter(e.target.value)} /></label>
    <div className="tabellenrahmen">
      <table className="datentabelle">
        <thead>{tabelle.getHeaderGroups().map(gruppe => <tr key={gruppe.id}>
          {gruppe.headers.map(kopf => {
            const sortierung = kopf.column.getIsSorted()
            return <th key={kopf.id} aria-sort={sortierung === 'asc' ? 'ascending' : sortierung ? 'descending' : 'none'}>
              <button onClick={kopf.column.getToggleSortingHandler()}>
                {flexRender(kopf.column.columnDef.header, kopf.getContext())}
                <span aria-hidden="true">{sortierung === 'asc' ? ' ↑' : sortierung ? ' ↓' : ' ↕'}</span>
              </button>
            </th>
          })}
        </tr>)}</thead>
        <tbody>{zeilen.map(zeile => <tr key={zeile.id}>{zeile.getVisibleCells().map(zelle =>
          <td key={zelle.id}>{flexRender(zelle.column.columnDef.cell, zelle.getContext())}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {!zeilen.length ? <p>Keine Treffer.</p> : <div className="actions">
      <button className="button quiet" disabled={!tabelle.getCanPreviousPage()} onClick={() => tabelle.previousPage()}>Zurück</button>
      <span>Seite {tabelle.getState().pagination.pageIndex + 1} von {tabelle.getPageCount()}</span>
      <button className="button quiet" disabled={!tabelle.getCanNextPage()} onClick={() => tabelle.nextPage()}>Weiter</button>
    </div>}
  </>
}
