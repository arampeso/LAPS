/** @file ArazPage.tsx
 * @brief Testbereich für die wiederverwendbaren Bausteine von LAPS.
 */
import { lazy, Suspense, useState } from 'react'
import { VideoTest } from '../components/VideoTest.tsx'
import BausteinKatalog, { Testhinweis } from '../testsichten/BausteinKatalog.tsx'
import { Navigate, NavLink, useParams } from 'react-router'
import { WhatsAppSettings } from '../components/WhatsAppSettings.tsx'
import { WhatsAppStatus } from '../components/WhatsAppStatus.tsx'
import {
  Area, Bar, CartesianGrid, ComposedChart, Funnel, FunnelChart, Line, Pie, PieChart,
  PolarAngleAxis, PolarGrid, Radar, RadarChart, RadialBar, RadialBarChart,
  ResponsiveContainer, Tooltip, Treemap, XAxis, YAxis,
} from 'recharts'

const Grafikeditor = lazy(() => import('../components/Grafikeditor.tsx'))
const tests = [
  { pfad: 'kacheln', titel: 'Kacheln', Ansicht: lazy(() => import('../testsichten/KachelTest.tsx')) },
  { pfad: 'sortieren', titel: 'Sortieren', Ansicht: lazy(() => import('../testsichten/SortierTest.tsx')) },
  { pfad: 'ablaeufe', titel: 'Abläufe', Ansicht: lazy(() => import('../testsichten/AblaufTest.tsx')) },
  { pfad: 'texterkennung', titel: 'Texterkennung', Ansicht: lazy(() => import('../testsichten/TextTest.tsx')) },
  { pfad: 'tabellen', titel: 'Tabellen', Ansicht: lazy(() => import('../testsichten/TabellenTest.tsx')) },
  { pfad: 'qr-code', titel: 'QR-Code', Ansicht: lazy(() => import('../testsichten/QrTest.tsx')) },
  { pfad: 'bildzuschnitt', titel: 'Bildzuschnitt', Ansicht: lazy(() => import('../testsichten/ZuschnittTest.tsx')) },
  { pfad: 'markdown', titel: 'Markdown', Ansicht: lazy(() => import('../testsichten/MarkdownTest.tsx')) },
]

const types = {
  Linie: 'M2 19 9 10l5 4 8-10',
  Balken: 'M4 20V12h3v8zM11 20V4h3v16zM18 20V9h3v11z',
  Fläche: 'M2 20V15l7-9 5 6 8-8v16z',
  Ring: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 2v5M17 12h5',
  Radar: 'M12 2 22 9l-4 12H6L2 9zM12 7l5 4-2 6H9l-2-6z',
  Trichter: 'M2 4h20l-8 11v5h-4v-5zM6 9h12',
  Kreis: 'M12 2a10 10 0 1 0 10 10H12ZM15 2v7h7a10 10 0 0 0-7-7Z',
  Querbalken: 'M3 4h18v3H3zM3 11h10v3H3zM3 18h14v3H3z',
  Radial: 'M12 2a10 10 0 1 1-10 10M12 6a6 6 0 1 1 0 12M12 10a2 2 0 0 1 0 4',
  Stufen: 'M2 20h5v-6h6V9h5V4h4',
  Punkte: 'M3 3v18h18M6 14h2v2H6zM11 7h2v2h-2zM15 11h2v2h-2zM19 3h2v2h-2z',
  Kombi: 'M4 20v-6h3v6zM11 20v-9h3v9zM18 20v-6h3v6zM2 10l9-6 6 5 5-6',
  Tacho: 'M2 18a10 10 0 0 1 20 0H2zm10 0 5-7',
  Treemap: 'M3 3h18v18H3zM12 3v18M12 10h9M3 15h9',
  Gruppiert: 'M3 20V9h3v11zM8 20V5h3v15zM14 20V3h3v17zM19 20v-8h3v8z',
  Gestapelt: 'M4 20V7h6v13zM4 13h6M14 20V3h6v17zM14 9h6',
  Schichten: 'M2 20V9l7-5 6 4 7-5v17zM2 15l7-4 6 3 7-5',
  Kumuliert: 'M3 3v18h18M6 17l5-3 4-6 6-5',
}
type Kind = keyof typeof types
const colors = ['#4381eb', '#18ac93', '#f3bb35', '#ed7955', '#9874df', '#659fad']
const sales = {
  labels: ['Jan–Feb', 'Mär–Apr', 'Mai–Jun', 'Jul–Aug', 'Sep–Okt', 'Nov–Dez'],
  values: [[8400, 12300, 9800, 15500, 13800, 19200], [11200, 9600, 15700, 13400, 18600, 22800]],
}
const channels = {
  labels: ['Web', 'E-Mail', 'Social', 'Events', 'Partner', 'Direkt'],
  values: [[85, 48, 73, 31, 56, 64], [64, 82, 95, 55, 39, 72]],
}
const pipeline = {
  labels: ['Kontakte', 'Gespräche', 'Demos', 'Angebote', 'Abschlüsse'],
  values: [[480, 302, 196, 128, 62], [620, 425, 280, 164, 87]],
}

/** @brief Zeigt die Testbereiche während der Entwicklung. @return Gewählte Ansicht */
export function ArazPage() {
  const { tab } = useParams()
  const [includeText, setIncludeText] = useState(() => localStorage.getItem('whatsapp.includeText') !== 'no')
  const test = tests.find(eintrag => eintrag.pfad === tab)
  if (tab && !test && !['bausteine', 'whatsapp', 'ffmpeg', 'grafikeditor'].includes(tab)) return <Navigate to="/araz" replace />
  return (
    <>
      <header>
        <h1>Araz-Ansicht</h1>
        <p>
          <strong>Persönlicher Testbereich von Araz.</strong> Hier teste ich während der Entwicklungsphase
          neue Funktionen und Bausteine. Später wird diese Ansicht entfernt oder in den Servicebereich
          verschoben.
        </p>
      </header>
      <nav className="tabs" aria-label="Araz-Ansichten">
        <NavLink to="/araz/bausteine">Bausteine</NavLink>
        <NavLink to="/araz" end>Diagramme</NavLink>
        <NavLink to="/araz/whatsapp">WhatsApp</NavLink>
        <NavLink to="/araz/ffmpeg">FFmpeg</NavLink>
        <NavLink to="/araz/grafikeditor">Grafikeditor</NavLink>
        {tests.map(eintrag => <NavLink key={eintrag.pfad} to={'/araz/' + eintrag.pfad}>{eintrag.titel}</NavLink>)}
      </nav>
      {tab === 'bausteine' && <BausteinKatalog />}
      <Testhinweis key={tab ?? 'diagramme'} tab={tab ?? 'diagramme'} />
      {test && (
        <Suspense fallback={<p>Test wird geladen …</p>}>
          <section className="bausteintest">
            <test.Ansicht />
          </section>
        </Suspense>
      )}
      {tab === 'grafikeditor' && (
        <Suspense fallback={<p>Grafikeditor wird geladen …</p>}>
          <Grafikeditor />
        </Suspense>
      )}
      {tab === 'ffmpeg' && <VideoTest />}
      <div hidden={!!tab}><Charts /></div>
      <div hidden={tab !== 'whatsapp'} className="whatsapp">
        <WhatsAppSettings includeText={includeText} onChange={value => {
          setIncludeText(value)
          localStorage.setItem('whatsapp.includeText', value ? 'yes' : 'no')
        }} />
        <WhatsAppStatus includeText={includeText} />
      </div>
    </>
  )
}

function Charts() {
  const [kind, setKind] = useState<Kind>('Linie')
  const [year, setYear] = useState(1)
  const byChannel = ['Ring', 'Radar', 'Kreis', 'Querbalken', 'Radial', 'Treemap'].includes(kind)
  const source = kind === 'Trichter' ? pipeline : byChannel ? channels : sales
  const title = kind === 'Tacho' ? 'Jahresziel für den Umsatz'
    : kind === 'Kumuliert' ? 'Umsatz seit Jahresbeginn'
    : source === sales ? 'Umsatz im Jahresverlauf'
    : source === channels ? 'Anfragen nach Kanal' : 'Vom Kontakt zum Abschluss'
  const format = (n: number) => n.toLocaleString('de-DE') + (source === sales ? ' €' : '')
  const split = ['Gestapelt', 'Schichten'].includes(kind)
  const values = source.values[year]
  const total = values.reduce((sum, value) => sum + value, 0)
  const data = source.labels.map((name, i) => {
    const online = Math.round(values[i] * [0.42, 0.58, 0.53, 0.64, 0.48, 0.7][i])
    return {
      name,
      value: kind === 'Kumuliert' ? values.slice(0, i + 1).reduce((sum, n) => sum + n, 0) : values[i],
      fill: source === sales || kind === 'Radar' ? colors[0] : colors[i],
      target: 10000 + year * 2000 + i * 1800,
      online,
      direct: values[i] - online,
    }
  })

  return (
      <section className="araz" aria-label="Diagramme testen">
        <header>
          <h2>Diagramme testen</h2>
          <small>Beispieldaten</small>
        </header>
        <div className="araz-types">
          {Object.entries(types).map(([name, path]) => (
            <button key={name} aria-pressed={kind === name} onClick={() => setKind(name as Kind)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d={path} />
              </svg>
              {name}
            </button>
          ))}
        </div>
        <div className="araz-panel">
          <div className="araz-tools">
            <h2>{title}</h2>
            <select aria-label="Beispieljahr" value={year} onChange={e => setYear(Number(e.target.value))}>
              <option value="0">2025</option>
              <option value="1">2026</option>
            </select>
          </div>
          {kind === 'Kombi' && <small>Blaue Säulen zeigen den Umsatz, die grüne Linie das Umsatzziel.</small>}
          {kind === 'Gruppiert' && <small>Blau zeigt den Umsatz, Grün das Umsatzziel.</small>}
          {split && <small>Blau zeigt den Online-Umsatz, Grün den Direktvertrieb. Darunter steht die Summe je Zeitraum.</small>}
          {kind === 'Tacho' && <small>{format(total)} von {format(100000)} Jahresziel erreicht</small>}
          <Chart kind={kind} data={data} format={format} />
          <dl className="araz-values">
            {data.map(row => (
              <div key={row.name}>
                <dt><i style={{ background: row.fill }} />{row.name}</dt>
                <dd>
                  {format(row.value)}
                  {kind === 'Kreis' && <small> · {Math.round(row.value / total * 100)} %</small>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
  )
}

interface ChartProps {
  kind: Kind
  data: { name: string; value: number; fill: string; target: number; online: number; direct: number }[]
  format: (value: number) => string
}

function Chart({ kind, data, format }: ChartProps) {
  const tooltip = (
    <Tooltip
      contentStyle={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 8 }}
      itemStyle={{ color: 'var(--ink)' }}
      formatter={value => format(Number(value))}
      cursor={{ fill: 'var(--side)' }}
    />
  )
  const axis = { tick: { fill: 'var(--muted)', fontSize: 13 }, axisLine: false, tickLine: false }
  const total = data.reduce((sum, row) => sum + row.value, 0)
  return (
    <div role="group" aria-label={kind + ' – Werte unter dem Diagramm'}>
      <ResponsiveContainer width="100%" height={320} initialDimension={{ width: 640, height: 320 }}>
        {kind === 'Treemap' ? (
          <Treemap data={data} dataKey="value" nameKey="name" colorPanel={colors} stroke="var(--bg)">
            {tooltip}
          </Treemap>
        ) : kind === 'Tacho' ? (
          <PieChart>
            <Pie data={[
              { name: 'Umsatz', value: total, fill: colors[0] },
              { name: 'Noch offen', value: 100000 - total, fill: 'var(--line)' },
            ]} dataKey="value" cy="72%" startAngle={180} endAngle={0}
              innerRadius="76%" outerRadius="98%" stroke="none" />
            <text x="50%" y="68%" textAnchor="middle" fill="var(--ink)" fontSize={34} fontWeight={700}>
              {Math.round(total / 1000)} %
            </text>
            {tooltip}
          </PieChart>
        ) : kind === 'Kreis' ? (
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" outerRadius="92%" stroke="var(--bg)" />
            {tooltip}
          </PieChart>
        ) : kind === 'Querbalken' ? (
          <ComposedChart layout="vertical" data={data}>
            <CartesianGrid horizontal={false} stroke="var(--line)" />
            <XAxis {...axis} type="number" domain={[0, 100]} />
            <YAxis {...axis} type="category" dataKey="name" width={65} />
            <Bar dataKey="value" name="Anfragen" radius={[0, 6, 6, 0]} maxBarSize={28} />
            {tooltip}
          </ComposedChart>
        ) : kind === 'Radial' ? (
          <RadialBarChart data={data} innerRadius="18%" outerRadius="100%" startAngle={90} endAngle={-270}>
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar dataKey="value" background={{ fill: 'var(--side)' }} cornerRadius={8} />
            {tooltip}
          </RadialBarChart>
        ) : kind === 'Ring' ? (
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="63%" outerRadius="94%"
              paddingAngle={2} stroke="none" cornerRadius={5} />
            <text x="50%" y="50%" textAnchor="middle" fill="var(--ink)" fontSize={34} fontWeight={700}>{total}</text>
            <text x="50%" y="50%" dy={24} textAnchor="middle" fill="var(--muted)">Anfragen</text>
            {tooltip}
          </PieChart>
        ) : kind === 'Radar' ? (
          <RadarChart data={data} outerRadius="70%">
            <PolarGrid stroke="var(--line)" />
            <PolarAngleAxis dataKey="name" tick={axis.tick} />
            <Radar dataKey="value" name="Anfragen" stroke={colors[0]} strokeWidth={3}
              fill={colors[0]} fillOpacity={0.22} dot />
            {tooltip}
          </RadarChart>
        ) : kind === 'Trichter' ? (
          <FunnelChart>
            <Funnel data={data} dataKey="value" nameKey="name" stroke="var(--bg)" strokeWidth={3} />
            {tooltip}
          </FunnelChart>
        ) : (
          <ComposedChart data={data.map(({ name, value, target, online, direct }) => ({
            name, value, target, online, direct,
          }))} margin={{ top: 12, right: 30, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
            <XAxis {...axis} dataKey="name" tickMargin={10} padding={{ left: 20, right: 10 }} />
            <YAxis {...axis} width={70} tickFormatter={format} />
            {tooltip}
            {kind === 'Gestapelt' && <Bar stackId="sales" name="Online" dataKey="online" fill={colors[0]} />}
            {kind === 'Gestapelt' && <Bar stackId="sales" name="Direktvertrieb" dataKey="direct" fill={colors[1]} />}
            {kind === 'Schichten' && <Area stackId="sales" name="Online" dataKey="online" stroke={colors[0]} fill={colors[0]} fillOpacity={0.65} />}
            {kind === 'Schichten' && <Area stackId="sales" name="Direktvertrieb" dataKey="direct" stroke={colors[1]} fill={colors[1]} fillOpacity={0.65} />}
            {kind === 'Kumuliert' && <Line name="Gesamtumsatz" dataKey="value" stroke={colors[0]} strokeWidth={3} />}
            {(kind === 'Balken' || kind === 'Kombi' || kind === 'Gruppiert') && (
              <Bar name="Umsatz" dataKey="value" fill={colors[0]} radius={[6, 6, 0, 0]} maxBarSize={64} />
            )}
            {kind === 'Gruppiert' && <Bar name="Ziel" dataKey="target" fill={colors[1]} radius={[6, 6, 0, 0]} maxBarSize={64} />}
            {kind === 'Kombi' && <Line name="Ziel" dataKey="target" stroke={colors[1]} strokeWidth={3} />}
            {kind === 'Stufen' && <Line name="Umsatz" dataKey="value" type="stepAfter" stroke={colors[0]} strokeWidth={3} />}
            {kind === 'Punkte' && <Line name="Umsatz" dataKey="value" stroke="none" dot={{ r: 7, fill: colors[0] }} />}
            {kind === 'Linie' && <Line name="Umsatz" dataKey="value" type="monotone" stroke={colors[0]} strokeWidth={3} dot={{ r: 5 }} />}
            {kind === 'Fläche' && <Area name="Umsatz" dataKey="value" type="monotone" stroke={colors[0]} strokeWidth={3} fill={colors[0]} fillOpacity={0.2} />}
          </ComposedChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
