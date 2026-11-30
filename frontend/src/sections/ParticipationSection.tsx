import { useEffect, useState } from 'react'
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { apiFetch, getPrefetchedData } from '../lib/api'
import { Card, Button, formatChartDate } from '../shared'

type CountRow = { categoria: string; total: number; porcentaje: number }
type Payload = {
  meta: { desde: string; hasta_exclusivo: string; primera_interaccion: string | null; ultima_interaccion: string | null }
  kpis: { interacciones: number; participantes: number }
  diario: { fecha: string; total: number }[]
  semanal: { semana: string; total: number }[]
  canales: CountRow[]
  tipos: CountRow[]
  horarios: { dia: number; hora: number; total: number }[]
}
const days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const control = 'interaction-filter-control'
const DEFAULT_PATH = '/dashboard/v2/participacion?'

export default function ParticipationSection({ token, reducedMotion, onOpenRecords }: { token: string; reducedMotion: boolean; onOpenRecords: (channel: string, from: string, to: string) => void }) {
  const [data, setData] = useState<Payload | null>(() => getPrefetchedData<Payload>(DEFAULT_PATH, token))
  const [tab, setTab] = useState<'actividad' | 'canales' | 'horarios' | 'tipos'>('actividad')
  const [scale, setScale] = useState<'diario' | 'semanal'>('diario')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [channel, setChannel] = useState('')
  const [channels, setChannels] = useState<string[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(() => !getPrefetchedData(DEFAULT_PATH, token))
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (from && to && from >= to) { setError('La fecha final debe ser posterior a la inicial.'); setLoading(false); return }
    const controller = new AbortController()
    const params = new URLSearchParams()
    if (from) params.set('desde', from)
    if (to) params.set('hasta_exclusivo', to)
    if (channel) params.set('canal', channel)
    setLoading(!getPrefetchedData(`/dashboard/v2/participacion?${params}`, token))
    setError('')
    apiFetch<Payload>(`/dashboard/v2/participacion?${params}`, token, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) { setData(result); if (!channel) setChannels(result.canales.map(row => row.categoria).filter(name => name !== '(sin dato)')) } })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudo cargar Participación.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [token, from, to, channel, retry])
  const chart = scale === 'diario' ? data?.diario.map(row => ({ fecha: row.fecha, total: row.total })) : data?.semanal.map(row => ({ fecha: row.semana, total: row.total }))
  const bars = tab === 'canales' ? data?.canales : data?.tipos
  const maxHour = Math.max(1, ...(data?.horarios ?? []).map(row => row.total))
  return <div className="space-y-5">
    <div className="dashboard-intro"><h2 className="text-2xl font-semibold text-white">Participación</h2><p className="mt-2 text-sm text-slate-400">Actividad registrada en la ventana seleccionada, con horario UTC.</p></div>
    <Card className="p-5"><div className="flex flex-wrap gap-3">
      <label className="text-xs text-slate-300">Desde<input className={control} type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label className="text-xs text-slate-300">Hasta (exclusivo)<input className={control} type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      <label className="text-xs text-slate-300">Canal<select className={control} value={channel} onChange={e => setChannel(e.target.value)}><option value="">Todos</option>{channels.map(item => <option key={item}>{item}</option>)}</select></label>
      <div className="self-end"><Button variant="ghost" onClick={() => { setFrom(''); setTo(''); setChannel('') }}>Limpiar</Button></div>
    </div></Card>
    {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-950/30 p-4 text-sm text-red-200">{error} <button className="underline" onClick={() => setRetry(x => x + 1)}>Reintentar</button></div>}
    {loading && <p role="status" className="text-sm text-slate-400">Cargando participación…</p>}
    {data && !loading && !error && <><p className="text-xs text-slate-400">Periodo UTC: {data.meta.desde} al {data.meta.hasta_exclusivo} (fin exclusivo). {data.meta.ultima_interaccion ? `Último registro: ${new Date(data.meta.ultima_interaccion).toLocaleString('es-MX')}.` : 'Sin registros con fecha.'}</p>
      {data.kpis.interacciones === 0 && <p className="text-sm text-slate-400">No hubo interacciones con estos filtros en el periodo.</p>}
      <div className="grid gap-4 sm:grid-cols-2"><Card className="p-5"><p className="text-sm text-slate-400">Interacciones</p><p className="mt-2 text-3xl text-white">{data.kpis.interacciones.toLocaleString('es-MX')}</p></Card><Card className="p-5"><p className="text-sm text-slate-400">Personas participantes</p><p className="mt-2 text-3xl text-white">{data.kpis.participantes.toLocaleString('es-MX')}</p></Card></div>
      <div role="tablist" aria-label="Vistas de participación" className="flex flex-wrap gap-2">{(['actividad', 'canales', 'horarios', 'tipos'] as const).map(item => <button key={item} role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={`quick-question-chip ${tab === item ? 'is-active' : ''}`}>{item[0].toUpperCase() + item.slice(1)}</button>)}</div>
      {tab === 'actividad' && <Card className="p-5"><div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-sm font-semibold text-white">Actividad {scale === 'diario' ? 'diaria' : 'semanal'}</h3><select aria-label="Escala temporal" className={control} value={scale} onChange={e => setScale(e.target.value as typeof scale)}><option value="diario">Por día</option><option value="semanal">Por semana</option></select></div>{scale === 'semanal' && <p className="mb-3 text-xs text-slate-400">La primera y última semana pueden ser parciales según el periodo.</p>}{chart?.length ? <div className="h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="fecha" tickFormatter={formatChartDate} tick={{ fill: 'var(--text-2)', fontSize: 11 }} minTickGap={20} /><YAxis allowDecimals={false} tick={{ fill: 'var(--text-2)', fontSize: 11 }} /><Tooltip /><Line type="linear" dataKey="total" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={!reducedMotion} /></LineChart></ResponsiveContainer></div> : <p className="text-sm text-slate-400">Sin datos en el periodo.</p>}</Card>}
      {(tab === 'canales' || tab === 'tipos') && <Card className="p-5"><h3 className="mb-4 text-sm font-semibold text-white">{tab === 'canales' ? 'Interacciones por canal' : 'Interacciones por tipo'}</h3>{bars?.length ? <div className="space-y-3">{bars.map(row => <div key={row.categoria}><div className="mb-1 flex justify-between gap-3 text-sm text-slate-200">{tab === 'canales' ? <button className="text-left text-emerald-300 underline" onClick={() => onOpenRecords(row.categoria, from || data.meta.desde, to || data.meta.hasta_exclusivo)}>{row.categoria}</button> : <span>{row.categoria}</span>}<span>{row.total} · {row.porcentaje}%</span></div><div className="h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${row.porcentaje}%` }} /></div></div>)}</div> : <p className="text-sm text-slate-400">Sin datos en el periodo.</p>}</Card>}
      {tab === 'horarios' && <Card className="overflow-x-auto p-5"><h3 className="mb-2 text-sm font-semibold text-white">Actividad por día y hora</h3><p className="mb-4 text-xs text-slate-400">Cada celda representa interacciones en una hora UTC.</p><div className="min-w-[720px] space-y-1">{days.map((day, d) => <div key={day} className="grid items-center gap-1" style={{ gridTemplateColumns: '38px repeat(24, minmax(0, 1fr))' }}><span className="text-xs text-slate-400">{day}</span>{Array.from({ length: 24 }, (_, h) => { const value = data.horarios[d * 24 + h]?.total ?? 0; return <div key={h} title={`${day} ${h}:00 UTC: ${value}`} aria-label={`${day} ${h}:00 UTC: ${value}`} className="aspect-square rounded-sm" style={{ backgroundColor: `rgba(23,109,82,${0.1 + value / maxHour * 0.9})` }} /> })}</div>)}<div className="ml-[42px] flex justify-between text-xs text-slate-500"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00 UTC</span></div></div></Card>}
    </>}
  </div>
}
