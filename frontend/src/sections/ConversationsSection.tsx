import { lazy, Suspense, useEffect, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { apiFetch, getPrefetchedData, type Interaction } from '../lib/api'
import { formatTopic } from '../lib/labels'
import { Button, Card } from '../shared'

const ExploreSection = lazy(() => import('./ExploreSection'))
type Aggregate = {
  meta: { desde: string; hasta_exclusivo: string }
  temas: { tema: string; total: number; negativas: number }[]
  sentimientos: { categoria: string; total: number }[]
  total: number
}
const names: Record<string, string> = { positivo: 'Positivo', neutral: 'Neutral', negativo: 'Negativo', sin_valoracion: 'Sin valoración' }
const colors: Record<string, string> = { positivo: 'var(--accent)', neutral: 'var(--text-3)', negativo: 'var(--negative)', sin_valoracion: 'var(--secondary)' }
const inputClass = 'interaction-filter-control'
const DEFAULT_PATH = '/dashboard/v2/conversaciones?'
const safeCsv = (value: unknown) => {
  const raw = String(value ?? '')
  const safe = /^[\s\u0000-\u001f]*[=+@\-]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}

export default function ConversationsSection({ token, reducedMotion, initialNegative = false, jump }: { token: string; reducedMotion: boolean; initialNegative?: boolean; jump?: { channel: string; from: string; to: string } | null }) {
  const [tab, setTab] = useState<'temas' | 'sentimiento' | 'registros' | 'explorar'>(jump ? 'registros' : 'temas')
  const [mode, setMode] = useState<'todos' | 'negativos'>(initialNegative ? 'negativos' : 'todos')
  const [from, setFrom] = useState(jump?.from ?? '')
  const [to, setTo] = useState(jump?.to ?? '')
  const [channel, setChannel] = useState(jump?.channel ?? '')
  const [topic, setTopic] = useState('')
  const [sentiment, setSentiment] = useState(initialNegative ? 'negativo' : '')
  const [offset, setOffset] = useState(0)
  const [limit, setLimit] = useState(25)
  const [data, setData] = useState<Aggregate | null>(() => getPrefetchedData<Aggregate>(DEFAULT_PATH, token))
  const [records, setRecords] = useState<Interaction[]>([])
  const [selectedRecord, setSelectedRecord] = useState<string | null>(null)
  const [detail, setDetail] = useState<(Interaction & { texto: string | null }) | null>(null)
  const [detailError, setDetailError] = useState('')
  const [total, setTotal] = useState(0)
  const [channels, setChannels] = useState<string[]>(() => getPrefetchedData<{ datos: { categoria: string }[] }>('/dashboard/explorar?agrupar_por=canal', token)?.datos.map(x => x.categoria) ?? [])
  const [topics, setTopics] = useState<string[]>(() => getPrefetchedData<Aggregate>(DEFAULT_PATH, token)?.temas.map(x => x.tema) ?? [])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(() => !getPrefetchedData(DEFAULT_PATH, token))
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    Promise.all([
      apiFetch<{ datos: { categoria: string }[] }>('/dashboard/explorar?agrupar_por=canal', token),
      apiFetch<Aggregate>(DEFAULT_PATH, token),
    ]).then(([c, t]) => { if (active) { setChannels(c.datos.map(x => x.categoria)); setTopics(t.temas.map(x => x.tema)) } }).catch(() => {})
    return () => { active = false }
  }, [token])
  useEffect(() => {
    if (from && to && from >= to) { setError('La fecha final debe ser posterior a la inicial.'); setLoading(false); return }
    const controller = new AbortController()
    const filters = new URLSearchParams()
    if (from) filters.set('desde', from)
    if (to) filters.set('hasta_exclusivo', to)
    if (channel) filters.set('canal', channel)
    if (topic) filters.set('tema', topic)
    if (sentiment) filters.set('sentimiento', sentiment)
    setLoading(!getPrefetchedData(`/dashboard/v2/conversaciones?${filters}`, token))
    setError('')
    apiFetch<Aggregate>(`/dashboard/v2/conversaciones?${filters}`, token, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData(result) })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las conversaciones.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [token, from, to, channel, topic, sentiment, retry])
  useEffect(() => {
    if (tab !== 'registros' || !data) return
    const controller = new AbortController()
    const filters = new URLSearchParams({ limit: String(limit), offset: String(offset) })
    setRecords([]); setTotal(0)
    filters.set('desde', from || data.meta.desde)
    filters.set('hasta_exclusivo', to || data.meta.hasta_exclusivo)
    if (channel) filters.set('canal', channel)
    if (topic) filters.set('tema_exacto', topic)
    if (sentiment) filters.set('sentimiento', sentiment)
    apiFetch<{ total: number; datos: Interaction[] }>(`/datos/interacciones?${filters}`, token, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) { setRecords(result.datos); setTotal(result.total) } })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los registros.') })
    return () => controller.abort()
  }, [token, tab, data?.meta.desde, data?.meta.hasta_exclusivo, from, to, channel, topic, sentiment, offset, limit, retry])
  useEffect(() => {
    if (!selectedRecord) return
    const controller = new AbortController()
    setDetail(null); setDetailError('')
    apiFetch<{ detalle: Interaction & { texto: string | null } }>(`/datos/interaccion/${encodeURIComponent(selectedRecord)}`, token, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setDetail(result.detalle) })
      .catch(reason => { if (!controller.signal.aborted) setDetailError(reason instanceof Error ? reason.message : 'No se pudo abrir el detalle.') })
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelectedRecord(null) }
    window.addEventListener('keydown', onKey)
    return () => { controller.abort(); window.removeEventListener('keydown', onKey) }
  }, [selectedRecord, token])
  const sorted = [...(data?.temas ?? [])].sort((a, b) => mode === 'negativos' ? b.negativas - a.negativas : b.total - a.total)
  const negative = data?.sentimientos.find(row => row.categoria === 'negativo')?.total ?? 0
  const valued = (data?.total ?? 0) - (data?.sentimientos.find(row => row.categoria === 'sin_valoracion')?.total ?? 0)
  const max = Math.max(1, ...sorted.map(x => mode === 'negativos' ? x.negativas : x.total))
  function exportCsv() {
    const headings = ['ID', 'Fecha UTC', 'Usuario', 'Alias', 'Canal', 'Tipo', 'Tema', 'Sentimiento', 'Reacciones']
    const csv = [headings.map(safeCsv).join(','), ...records.map(row => [row.id_interaccion, row.fecha_hora, row.id_usuario, row.alias_usuario, row.canal, row.tipo, row.tema, row.sentimiento, row.reacciones_recibidas].map(safeCsv).join(','))].join('\r\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'conversaciones-pagina.csv'; link.click(); URL.revokeObjectURL(url)
  }
  return <div className="space-y-5"><div><h2 className="text-2xl font-semibold text-white">Conversaciones</h2><p className="mt-2 text-sm text-slate-400">Temas, tono y registros de las interacciones.</p></div>
    <Card className="flex flex-wrap gap-3 p-5"><label className="text-xs text-slate-300">Desde<input className={inputClass} type="date" value={from} onChange={e => { setFrom(e.target.value); setOffset(0) }} /></label><label className="text-xs text-slate-300">Hasta (exclusivo)<input className={inputClass} type="date" value={to} onChange={e => { setTo(e.target.value); setOffset(0) }} /></label><label className="text-xs text-slate-300">Canal<select className={inputClass} value={channel} onChange={e => { setChannel(e.target.value); setOffset(0) }}><option value="">Todos</option>{channels.map(x => <option key={x}>{x}</option>)}</select></label><label className="text-xs text-slate-300">Tema<select className={inputClass} value={topic} onChange={e => { setTopic(e.target.value); setOffset(0) }}><option value="">Todos</option>{topics.map(x => <option key={x} value={x}>{formatTopic(x)}</option>)}</select></label><label className="text-xs text-slate-300">Sentimiento<select className={inputClass} value={sentiment} onChange={e => { setSentiment(e.target.value); setOffset(0) }}><option value="">Todos</option>{Object.entries(names).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><div className="self-end"><Button variant="ghost" onClick={() => { setFrom(''); setTo(''); setChannel(''); setTopic(''); setSentiment(''); setOffset(0) }}>Limpiar</Button></div></Card>
    {error && <p role="alert" className="text-sm text-red-300">{error} <button className="underline" onClick={() => setRetry(x => x + 1)}>Reintentar</button></p>}{loading && <p role="status" className="text-sm text-slate-400">Cargando conversaciones…</p>}
    {data && !loading && !error && <p className="text-xs text-slate-400">{data.total} interacciones en el periodo UTC {data.meta.desde} a {data.meta.hasta_exclusivo} (fin exclusivo).</p>}
    {data && !loading && !error && <Card className="p-5"><p className="text-sm text-slate-400">Interacciones negativas en la selección</p><p className="mt-2 text-3xl text-white">{negative.toLocaleString('es-MX')}</p><p className="mt-1 text-xs text-slate-400">{valued ? `${(100 * negative / valued).toFixed(1)}% de ${valued} valoradas` : 'Sin interacciones valoradas para calcular porcentaje'}</p></Card>}
    <div role="tablist" aria-label="Vistas de conversaciones" className="flex flex-wrap gap-2">{(['temas', 'sentimiento', 'registros', 'explorar'] as const).map(x => <button key={x} role="tab" aria-selected={tab === x} className={`quick-question-chip ${tab === x ? 'is-active' : ''}`} onClick={() => setTab(x)}>{x[0].toUpperCase() + x.slice(1)}</button>)}</div>
    {tab === 'temas' && <Card className="p-5"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-semibold text-white">Temas de conversación</h3><div className="flex gap-2"><button className={`quick-question-chip ${mode === 'todos' ? 'is-active' : ''}`} onClick={() => setMode('todos')}>Todos</button><button className={`quick-question-chip ${mode === 'negativos' ? 'is-active' : ''}`} onClick={() => setMode('negativos')}>Negativos</button></div></div>{sorted.length ? <div className="space-y-3">{sorted.map(row => <div key={row.tema}><div className="mb-1 flex justify-between gap-3 text-sm text-slate-200"><span>{formatTopic(row.tema)}</span><span>{mode === 'negativos' ? row.negativas : row.total}</span></div><div className="h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${100 * (mode === 'negativos' ? row.negativas : row.total) / max}%` }} /></div></div>)}</div> : <p className="text-sm text-slate-400">Sin resultados.</p>}</Card>}
    {tab === 'sentimiento' && <Card className="p-5"><h3 className="mb-4 text-sm font-semibold text-white">Distribución de sentimiento</h3>{data?.sentimientos.some(x => x.total > 0) ? <><div className="h-64"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.sentimientos} dataKey="total" nameKey="categoria" innerRadius={60} outerRadius={105} isAnimationActive={!reducedMotion}>{data.sentimientos.map(x => <Cell key={x.categoria} fill={colors[x.categoria] ?? 'var(--text-3)'} />)}</Pie><Tooltip formatter={(value, name) => [value, names[String(name)] ?? name]} /></PieChart></ResponsiveContainer></div><div className="flex flex-wrap justify-center gap-4 text-sm text-slate-300">{data.sentimientos.map(x => <span key={x.categoria}>{names[x.categoria] ?? x.categoria}: {x.total}</span>)}</div></> : <p className="text-sm text-slate-400">Sin datos valorados en el periodo.</p>}</Card>}
    {tab === 'registros' && <Card className="overflow-hidden"><div className="flex flex-wrap justify-between gap-3 p-5"><div><h3 className="text-sm font-semibold text-white">Registros</h3><p className="text-xs text-slate-400">{total} resultados; CSV de la página visible. Selecciona una fila para leer el detalle.</p></div><div className="flex gap-2"><select aria-label="Filas por página" className={inputClass} value={limit} onChange={e => { setLimit(Number(e.target.value)); setOffset(0) }}><option value={25}>25</option><option value={50}>50</option></select><Button disabled={!records.length} onClick={exportCsv}>Exportar CSV</Button></div></div><div className="overflow-x-auto"><table className="w-full min-w-[880px] text-left text-sm"><thead><tr className="border-y border-slate-800 text-slate-400">{['Fecha UTC', 'Usuario', 'Canal', 'Tema', 'Sentimiento', 'Reacciones'].map(x => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody>{records.map(row => <tr key={row.id_interaccion} tabIndex={0} role="button" aria-label={`Ver detalle de la interacción ${row.id_interaccion}`} onClick={() => setSelectedRecord(row.id_interaccion)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedRecord(row.id_interaccion) } }} className="interaction-row border-b border-slate-800/60 text-slate-300"><td className="px-4 py-3">{row.fecha_hora ? new Date(row.fecha_hora).toLocaleString('es-MX', { timeZone: 'UTC' }) : '—'}</td><td className="px-4 py-3">{row.alias_usuario || row.id_usuario}</td><td className="px-4 py-3">{row.canal || '—'}</td><td className="px-4 py-3">{formatTopic(row.tema || '(sin dato)')}</td><td className="px-4 py-3">{row.sentimiento === null ? 'Sin valoración' : row.sentimiento.toFixed(3)}</td><td className="px-4 py-3">{row.reacciones_recibidas ?? 0}</td></tr>)}</tbody></table>{!records.length && <p className="p-5 text-sm text-slate-400">Sin resultados.</p>}</div><div className="flex items-center justify-between p-4 text-xs text-slate-300"><span>Página {Math.floor(offset / limit) + 1} de {Math.max(1, Math.ceil(total / limit))}</span><div className="flex gap-2"><Button variant="ghost" disabled={offset === 0} onClick={() => setOffset(x => Math.max(0, x - limit))}>Anterior</Button><Button variant="ghost" disabled={offset + limit >= total} onClick={() => setOffset(x => x + limit)}>Siguiente</Button></div></div></Card>}
    {selectedRecord && <div className="interaction-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedRecord(null) }}><section role="dialog" aria-modal="true" aria-labelledby="record-detail-title" className="interaction-detail-panel"><div className="interaction-detail-heading"><h3 id="record-detail-title" className="text-lg font-semibold text-white">Detalle de interacción</h3><button className="interaction-close" onClick={() => setSelectedRecord(null)}>Cerrar</button></div>{detailError && <p role="alert" className="p-5 text-red-300">{detailError}</p>}{!detail && !detailError && <p role="status" className="p-5 text-slate-400">Cargando detalle…</p>}{detail && <div className="space-y-3 p-5 text-sm text-slate-300"><p><strong>ID:</strong> {detail.id_interaccion}</p><p><strong>Usuario:</strong> {detail.alias_usuario || detail.id_usuario}</p><p><strong>Fecha:</strong> {detail.fecha_hora ? new Date(detail.fecha_hora).toLocaleString('es-MX', { timeZone: 'UTC' }) : 'Sin fecha'} UTC</p><p><strong>Canal:</strong> {detail.canal || 'Sin dato'} · <strong>Tema:</strong> {formatTopic(detail.tema || '(sin dato)')}</p><p><strong>Texto:</strong> {detail.texto || 'No hay texto registrado.'}</p><p className="text-xs text-slate-500">No se muestran ubicaciones ni registros en cuarentena.</p></div>}</section></div>}
    {tab === 'explorar' && <Suspense fallback={<p>Cargando explorador…</p>}><ExploreSection token={token} reducedMotion={reducedMotion} /></Suspense>}
  </div>
}
