import { useEffect, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { apiFetch, getPrefetchedData } from '../lib/api'
import { Button, Card, formatChartDate } from '../shared'

type Interest = { interes: string; usuarios: number; con_asistencia: number; porcentaje_con_asistencia: number; asistencias: number }
type Payload = {
  por_interes: Interest[]
  por_plataforma: { plataforma: string; usuarios: number }[]
  asistencia: { usuarios: number; asistencias: number; con_asistencia: number; sin_consentimiento: number; ninguno: number; pocos: number; varios: number; muchos: number; sin_dato: number }
  region_autorizada: { pais: string; usuarios: number }[]
  actividad_eventos: { meta: { desde: string; hasta_exclusivo: string }; diario: { fecha: string; conversaciones: number; rsvp: number }[]; nota: string }
}
const inputClass = 'interaction-filter-control'
const DEFAULT_PATH = '/dashboard/v2/eventos?'
const tramos = [
  { key: 'ninguno', label: 'Ninguno' }, { key: 'pocos', label: '1 a 2' },
  { key: 'varios', label: '3 a 5' }, { key: 'muchos', label: '6 o más' },
] as const

export default function EventsSection({ token, reducedMotion }: { token: string; reducedMotion: boolean }) {
  const [tab, setTab] = useState<'intereses' | 'asistencia' | 'difusion' | 'actividad' | 'region'>('intereses')
  const [interest, setInterest] = useState('')
  const [platform, setPlatform] = useState('')
  const [attendance, setAttendance] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [catalog, setCatalog] = useState<Payload | null>(() => getPrefetchedData<Payload>(DEFAULT_PATH, token))
  const [data, setData] = useState<Payload | null>(() => getPrefetchedData<Payload>(DEFAULT_PATH, token))
  const [all, setAll] = useState(false)
  const [attendanceMode, setAttendanceMode] = useState<'personas' | 'asistencias'>('personas')
  const [loading, setLoading] = useState(() => !getPrefetchedData(DEFAULT_PATH, token))
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (from && to && from >= to) { setError('La fecha final debe ser posterior a la inicial.'); setLoading(false); return }
    const controller = new AbortController()
    const params = new URLSearchParams()
    if (interest) params.set('interes', interest)
    if (platform) params.set('plataforma', platform)
    if (attendance) params.set('asistencia', attendance)
    if (from) params.set('desde', from)
    if (to) params.set('hasta_exclusivo', to)
    setLoading(!getPrefetchedData(`/dashboard/v2/eventos?${params}`, token)); setError('')
    apiFetch<Payload>(`/dashboard/v2/eventos?${params}`, token, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) { setData(result); if (!interest && !platform && !attendance) setCatalog(result) } })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar Eventos.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [token, interest, platform, attendance, from, to, retry])
  const maxInterest = Math.max(1, ...(data?.por_interes ?? []).map(row => row.usuarios))
  const maxPlatform = Math.max(1, ...(data?.por_plataforma ?? []).map(row => row.usuarios))
  const maxRegion = Math.max(1, ...(data?.region_autorizada ?? []).map(row => row.usuarios))
  const maxAttendance = Math.max(1, ...(data?.por_interes ?? []).map(row => attendanceMode === 'personas' ? row.con_asistencia : row.asistencias))
  const locationCount = (data?.region_autorizada ?? []).reduce((sum, row) => sum + row.usuarios, 0)
  const activity = data?.actividad_eventos
  return <div className="space-y-5">
    <div><h2 className="text-2xl font-semibold text-white">Eventos</h2><p className="mt-2 text-sm text-slate-400">Intereses y asistencia histórica del padrón; las conversaciones y RSVP pertenecen al periodo de interacción.</p></div>
    <Card className="flex flex-wrap gap-3 p-5"><label className="text-xs text-slate-300">Interés<select className={inputClass} value={interest} onChange={e => setInterest(e.target.value)}><option value="">Todos</option>{catalog?.por_interes.filter(x => x.interes !== '(sin dato)').map(x => <option key={x.interes}>{x.interes}</option>)}</select></label><label className="text-xs text-slate-300">Plataforma<select className={inputClass} value={platform} onChange={e => setPlatform(e.target.value)}><option value="">Todas</option>{catalog?.por_plataforma.filter(x => x.plataforma !== '(sin dato)').map(x => <option key={x.plataforma}>{x.plataforma}</option>)}</select></label><label className="text-xs text-slate-300">Asistencia<select className={inputClass} value={attendance} onChange={e => setAttendance(e.target.value)}><option value="">Todos</option>{tramos.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select></label><div className="self-end"><Button variant="ghost" onClick={() => { setInterest(''); setPlatform(''); setAttendance('') }}>Limpiar</Button></div></Card>
    {error && <p role="alert" className="text-sm text-red-300">{error} <button className="underline" onClick={() => setRetry(x => x + 1)}>Reintentar</button></p>}{loading && <p role="status" className="text-sm text-slate-400">Cargando Eventos…</p>}
    {data && !loading && !error && <>
      <div className="grid gap-4 sm:grid-cols-3"><Card className="p-5"><p className="text-sm text-slate-400">Usuarios en la selección</p><p className="mt-2 text-3xl text-white">{data.asistencia.usuarios.toLocaleString('es-MX')}</p></Card><Card className="p-5"><p className="text-sm text-slate-400">Con asistencia previa</p><p className="mt-2 text-3xl text-white">{data.asistencia.con_asistencia.toLocaleString('es-MX')}</p></Card><Card className="p-5"><p className="text-sm text-slate-400">Asistencias históricas declaradas</p><p className="mt-2 text-3xl text-white">{data.asistencia.asistencias.toLocaleString('es-MX')}</p></Card></div>
      <div role="tablist" aria-label="Vistas de eventos" className="flex flex-wrap gap-2">{(['intereses', 'asistencia', 'difusion', 'actividad', 'region'] as const).map(x => <button role="tab" aria-selected={tab === x} key={x} onClick={() => setTab(x)} className={`quick-question-chip ${tab === x ? 'is-active' : ''}`}>{({ intereses: 'Intereses', asistencia: 'Asistencia', difusion: 'Difusión', actividad: 'Actividad', region: 'Región' })[x]}</button>)}</div>
      {tab === 'intereses' && <Card className="p-5"><div className="mb-4 flex justify-between gap-3"><h3 className="text-sm font-semibold text-white">Interés principal declarado</h3><button className="text-xs text-emerald-300 underline" onClick={() => setAll(!all)}>{all ? 'Ver cinco' : 'Ver todos'}</button></div><div className="space-y-3">{data.por_interes.slice(0, all ? undefined : 5).map(row => <div key={row.interes}><div className="mb-1 flex justify-between gap-2 text-sm text-slate-300"><span>{row.interes}</span><span>{row.usuarios}</span></div><div className="h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full event-interest-bar" style={{ width: `${100 * row.usuarios / maxInterest}%` }} /></div></div>)}</div>{!data.por_interes.length && <p className="text-sm text-slate-400">Sin resultados.</p>}</Card>}
      {tab === 'asistencia' && <Card className="p-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-semibold text-white">Asistencia previa por interés</h3><select className={inputClass} aria-label="Medida de asistencia" value={attendanceMode} onChange={e => setAttendanceMode(e.target.value as typeof attendanceMode)}><option value="personas">Personas con asistencia</option><option value="asistencias">Asistencias acumuladas</option></select></div><div className="space-y-3">{data.por_interes.map(row => { const value = attendanceMode === 'personas' ? row.con_asistencia : row.asistencias; return <div key={row.interes}><div className="mb-1 flex justify-between gap-3 text-sm text-slate-300"><span>{row.interes}</span><span>{attendanceMode === 'personas' ? `${value} de ${row.usuarios} (${row.porcentaje_con_asistencia}%)` : value}</span></div><div className="h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full bg-amber-400" style={{ width: `${100 * value / maxAttendance}%` }} /></div></div> })}</div><p className="mt-4 text-xs text-slate-400">Sin dato de asistencia: {data.asistencia.sin_dato}. La asistencia declarada no predice aforo.</p></Card>}
      {tab === 'difusion' && <Card className="p-5"><h3 className="mb-4 text-sm font-semibold text-white">Plataforma principal {interest ? `de ${interest}` : 'de la selección'}</h3><div className="space-y-3">{data.por_plataforma.map(row => <div key={row.plataforma}><div className="mb-1 flex justify-between gap-3 text-sm text-slate-300"><span>{row.plataforma}</span><span>{row.usuarios}</span></div><div className="h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full event-platform-bar" style={{ width: `${100 * row.usuarios / maxPlatform}%` }} /></div></div>)}</div>{!data.por_plataforma.length && <p className="text-sm text-slate-400">Sin resultados.</p>}<p className="mt-4 text-xs text-slate-400">Plataforma principal declarada por el usuario; no es el canal de interacciones.</p></Card>}
      {tab === 'actividad' && activity && <Card className="p-5"><div className="flex flex-wrap gap-3"><label className="text-xs text-slate-300">Desde<input className={inputClass} type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label className="text-xs text-slate-300">Hasta (exclusivo)<input className={inputClass} type="date" value={to} onChange={e => setTo(e.target.value)} /></label><div className="self-end"><Button variant="ghost" onClick={() => { setFrom(''); setTo('') }}>Restablecer periodo</Button></div></div><h3 className="mt-6 text-sm font-semibold text-white">Conversaciones sobre eventos y RSVP por día</h3><p className="mt-1 text-xs text-slate-400">{activity.meta.desde} al {activity.meta.hasta_exclusivo}, UTC; fin exclusivo. {activity.nota}</p><div className="mt-5 h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={activity.diario}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="fecha" tickFormatter={formatChartDate} tick={{ fill: 'var(--text-2)', fontSize: 11 }} minTickGap={20} /><YAxis allowDecimals={false} tick={{ fill: 'var(--text-2)', fontSize: 11 }} /><Tooltip /><Line type="linear" dataKey="conversaciones" name="Conversaciones de eventos" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={!reducedMotion} /><Line type="linear" dataKey="rsvp" name="RSVP registrados" stroke="var(--secondary)" strokeWidth={2} dot={false} isAnimationActive={!reducedMotion} /></LineChart></ResponsiveContainer></div><p className="mt-3 text-xs text-slate-400">Conversaciones: {activity.diario.reduce((sum, row) => sum + row.conversaciones, 0)}. RSVP: {activity.diario.reduce((sum, row) => sum + row.rsvp, 0)}. Un RSVP no confirma asistencia.</p></Card>}
      {tab === 'region' && <Card className="p-5"><h3 className="mb-2 text-sm font-semibold text-white">País con ubicación autorizada</h3><p className="mb-4 text-xs text-slate-400">Cobertura: {locationCount} de {data.asistencia.usuarios} usuarios seleccionados. Sin consentimiento: {data.asistencia.sin_consentimiento}. Sin coordenadas ni ubicaciones individuales.</p><div className="space-y-3">{data.region_autorizada.map(row => <div key={row.pais}><div className="mb-1 flex justify-between gap-3 text-sm text-slate-300"><span>{row.pais}</span><span>{row.usuarios} usuarios</span></div><div className="h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full event-region-bar" style={{ width: `${100 * row.usuarios / maxRegion}%` }} /></div></div>)}</div>{!data.region_autorizada.length && <p className="text-sm text-slate-400">No hay ubicación autorizada para esta selección.</p>}</Card>}
    </>}
  </div>
}
