import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Activity, ArrowUpRight, BarChart3, Home, LockKeyhole, LogOut, MessageSquareText, Radio, SlidersHorizontal, Users, Wifi, WifiOff } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { API_URL, apiFetch, type EdadRow, type ExploreGroupBy, type ExploreRow, type Interaction, type Kpis, type SentimientoRow, type TemaRow, WS_URL } from './lib/api'

const TOKEN_KEY = 'community360_access_token'

type ButtonProps = { children: ReactNode; onClick?: () => void; type?: 'button' | 'submit'; variant?: 'primary' | 'ghost'; disabled?: boolean; ariaLabel?: string }
function Button({ children, onClick, type = 'button', variant = 'primary', disabled, ariaLabel }: ButtonProps) {
  return <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel} className={`ui-button inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300 disabled:cursor-not-allowed disabled:opacity-50 ${variant === 'primary' ? 'bg-blue-600 text-white hover:bg-blue-500' : 'border border-slate-700 bg-slate-900/70 text-slate-200 hover:border-slate-500 hover:bg-slate-800'}`}>
    {children}
  </button>
}

function Card({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <section style={style} className={`dashboard-card rounded-2xl border border-slate-800/80 bg-[#0c1422] ${className}`}>{children}</section>
}

function Badge({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'amber' | 'slate' }) {
  const tones = { blue: 'border-blue-500/25 bg-blue-500/10 text-blue-300', amber: 'border-amber-500/25 bg-amber-500/10 text-amber-300', slate: 'border-slate-700 bg-slate-800/70 text-slate-400' }
  return <span className={`inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>
}

function QuickQuestionRow({ label, items }: { label: string; items: { text: string; active: boolean; onClick: () => void }[] }) {
  return <div className="quick-questions" aria-label={label}>
    <span className="quick-questions-label">{label}</span>
    <div className="quick-questions-chips">
      {items.map(item => <button key={item.text} type="button" className={`quick-question-chip${item.active ? ' is-active' : ''}`} aria-pressed={item.active} onClick={item.onClick}>{item.text}</button>)}
    </div>
  </div>
}

function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, password }),
      })
      if (response.status === 401) throw new Error('Usuario o contraseña incorrectos')
      if (!response.ok) throw new Error('No se pudo iniciar sesión. Verifica que la API esté disponible.')
      const data: { access_token: string; token_type: string; rol: string } = await response.json()
      localStorage.setItem(TOKEN_KEY, data.access_token)
      onLogin(data.access_token)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo conectar con el servidor.')
    } finally {
      setLoading(false)
    }
  }

  return <main className="login-shell relative grid min-h-screen place-items-center overflow-hidden px-5 py-12">
    <div className="pointer-events-none absolute -right-40 -top-44 h-[32rem] w-[32rem] rounded-full border border-blue-900/30" />
    <div className="pointer-events-none absolute -right-24 -top-28 h-[24rem] w-[24rem] rounded-full border border-blue-900/25" />
    <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 bg-blue-950/20 blur-3xl" />
    <div className="relative w-full max-w-md">
      <div className="mb-8 flex items-center gap-3">
        <div className="brand-mark grid h-11 w-11 place-items-center rounded-2xl border border-blue-400/30 bg-blue-500/10 text-blue-200"><Activity size={22} /></div>
        <div><p className="font-code text-xs text-blue-300">COMMUNITY</p><h1 className="text-xl font-semibold tracking-wide text-white">360</h1></div>
      </div>
      <Card className="login-card p-7 sm:p-9">
        <div className="mb-8"><Badge tone="slate">Panel de gestión</Badge><h2 className="mt-5 text-2xl font-semibold text-white">Inicia sesión</h2><p className="mt-2 text-sm leading-6 text-slate-400">Accede a las métricas y actividad de tu comunidad.</p></div>
        <form onSubmit={submit} className="space-y-5">
          <label className="block text-sm font-medium text-slate-300">Usuario
            <input autoComplete="username" required value={usuario} onChange={e => setUsuario(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-700 bg-[#080d18] px-3.5 py-3 text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20" placeholder="Tu usuario" />
          </label>
          <label className="block text-sm font-medium text-slate-300">Contraseña
            <input autoComplete="current-password" required type="password" value={password} onChange={e => setPassword(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-700 bg-[#080d18] px-3.5 py-3 text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20" placeholder="Tu contraseña" />
          </label>
          {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-950/30 px-3.5 py-3 text-sm text-red-300">{error}</p>}
          <Button type="submit" disabled={loading}>{loading ? 'Conectando…' : 'Entrar'}<ArrowUpRight size={16} /></Button>
        </form>
        <div className="mt-7 flex items-center gap-2 border-t border-slate-800 pt-5 text-xs text-slate-500"><LockKeyhole size={14} /> Conexión protegida por autenticación</div>
      </Card>
    </div>
  </main>
}

type DashboardPayload = {
  kpis: Kpis
  devices: { nombre: string; total: number }[]
  countries: { pais: string; total: number }[]
  dates: { fecha: string; total: number }[]
  interactions: Interaction[]
  sentiment: SentimientoRow[]
  topics: TemaRow[]
  ages: EdadRow[]
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return reduced
}

function useCountUp(target: number, decimals: number, enabled: boolean, reducedMotion: boolean, played: { current: boolean }) {
  const [value, setValue] = useState(reducedMotion || !enabled || played.current ? target : 0)
  useEffect(() => {
    if (!enabled || reducedMotion) { setValue(target); return }
    if (played.current) { setValue(target); return }
    played.current = true
    let frame = 0
    let start: number | null = null
    const initial = 0
    const duration = 900
    const tick = (now: number) => {
      if (start === null) start = now
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      setValue(initial + (target - initial) * eased)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, enabled, reducedMotion, played])
  return Number(value.toFixed(decimals))
}

function Metric({ title, value, detail, icon, accent = 'blue', loading = false, order = 0, reducedMotion = false, played }: { title: string; value: number | null; detail: string; icon: ReactNode; accent?: 'blue' | 'amber'; loading?: boolean; order?: number; reducedMotion?: boolean; played: { current: boolean } }) {
  const animated = useCountUp(value ?? 0, title === 'Sentimiento promedio' ? 3 : title === 'Consentimiento' ? 1 : 0, value !== null, reducedMotion, played)
  const shown = value === null ? '—' : title === 'Consentimiento' ? `${animated.toFixed(1)}%` : title === 'Sentimiento promedio' ? animated.toFixed(3) : new Intl.NumberFormat('es-MX').format(animated)
  return <Card style={{ '--stagger-index': order } as CSSProperties} className={`metric-card p-5 transition-colors duration-200 hover:border-slate-700 ${loading ? 'skeleton-card' : 'reveal-card'}`}>
    <div className="flex items-start justify-between"><p className="text-sm text-slate-400">{title}</p><span className={`grid h-9 w-9 place-items-center rounded-lg ${accent === 'blue' ? 'bg-blue-500/10 text-blue-300' : 'bg-amber-500/10 text-amber-300'}`}>{icon}</span></div>
    <p className={`mt-5 font-code text-3xl font-medium tracking-tight text-white ${loading ? 'skeleton-line skeleton-number' : ''}`}>{loading ? '' : shown}</p><p className={`mt-2 text-xs text-slate-500 ${loading ? 'skeleton-line skeleton-detail' : ''}`}>{loading ? '' : detail}</p>
  </Card>
}

type DeviceOption = { id_dispositivo: string | number; nombre: string }
type UserProfile = { id_usuario: string; alias: string; rango_edad: string; interes_principal: string; plataforma_principal: string; es_artista: boolean; estatus: string; consentimiento_datos: boolean; pais: string }

function InteractionsSection({ token, format }: { token: string; format: Intl.NumberFormat }) {
  const [devices, setDevices] = useState<DeviceOption[]>([])
  const [rows, setRows] = useState<Interaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [device, setDevice] = useState('')
  const [sentiment, setSentiment] = useState('')
  const [topic, setTopic] = useState('')
  const [debouncedTopic, setDebouncedTopic] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedUser, setSelectedUser] = useState<string | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [recent, setRecent] = useState<Interaction[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const closeRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let active = true
    apiFetch<{ datos: DeviceOption[] }>('/datos/dispositivos', token)
      .then(result => { if (active) setDevices(result.datos) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los dispositivos.') })
    return () => { active = false }
  }, [token])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedTopic(topic.trim()), 400)
    return () => window.clearTimeout(timer)
  }, [topic])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ limit: '100' })
    if (device) params.set('dispositivo', device)
    if (sentiment) params.set('sentimiento', sentiment)
    if (debouncedTopic) params.set('tema', debouncedTopic)
    if (from) params.set('desde', from)
    if (to) params.set('hasta', to)
    setLoading(true)
    setError('')
    apiFetch<{ total: number; limit: number; offset: number; datos: Interaction[] }>(`/datos/interacciones?${params.toString()}`, token)
      .then(result => { if (active) setRows(result.datos) })
      .catch(reason => { if (active) { setRows([]); setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las interacciones.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, device, sentiment, debouncedTopic, from, to])

  useEffect(() => {
    if (!selectedUser) return
    let active = true
    setDetailLoading(true)
    setDetailError('')
    setProfile(null)
    setRecent([])
    apiFetch<{ perfil: UserProfile; interacciones: Interaction[] }>(`/datos/usuario/${encodeURIComponent(selectedUser)}`, token)
      .then(result => { if (active) { setProfile(result.perfil); setRecent(result.interacciones) } })
      .catch(reason => { if (active) setDetailError(reason instanceof Error ? reason.message : 'No se pudo cargar el perfil.') })
      .finally(() => { if (active) setDetailLoading(false) })
    return () => { active = false }
  }, [token, selectedUser])

  useEffect(() => {
    if (!selectedUser) return
    closeRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedUser(null)
      if (event.key === 'Tab') { event.preventDefault(); closeRef.current?.focus() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      returnFocusRef.current?.focus()
    }
  }, [selectedUser])

  function clearFilters() {
    setDevice('')
    setSentiment('')
    setTopic('')
    setDebouncedTopic('')
    setFrom('')
    setTo('')
  }

  function applyQuickFilter(next: { device?: string; sentiment?: string }) {
    setDevice(next.device ?? '')
    setSentiment(next.sentiment ?? '')
    setTopic('')
    setDebouncedTopic('')
    setFrom('')
    setTo('')
  }

  function exportCsv() {
    if (!rows.length) return
    const headers = ['id_interaccion', 'id_usuario', 'fecha_hora', 'canal', 'tipo', 'tema', 'sentimiento', 'idioma', 'dispositivo', 'reacciones_recibidas']
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const csv = [headers.join(','), ...rows.map(row => [row.id_interaccion, row.id_usuario, row.fecha_hora, row.canal, row.tipo, row.tema, row.sentimiento, row.idioma, row.dispositivo, row.reacciones_recibidas].map(escape).join(','))].join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'interacciones.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  function openUser(row: HTMLTableRowElement, userId: string | number) {
    returnFocusRef.current = row
    setSelectedUser(String(userId))
  }

  const inputClass = 'interaction-filter-control'
  return <>
    <Card className="data-table-card overflow-hidden">
      <div className="interaction-card-heading flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div><h2 className="text-sm font-semibold text-slate-100">Últimas interacciones</h2><p className="mt-1 text-xs text-slate-500">Filtra registros y selecciona una fila para ver el perfil</p></div>
        <Badge>{loading ? 'Cargando' : `${rows.length} registros`}</Badge>
      </div>
      <QuickQuestionRow label="Atajos:" items={[
        { text: 'Todas', active: !device && !sentiment && !topic && !from && !to, onClick: () => applyQuickFilter({}) },
        { text: 'Positivas', active: sentiment === 'positivo' && !device && !topic && !from && !to, onClick: () => applyQuickFilter({ sentiment: 'positivo' }) },
        { text: 'Negativas', active: sentiment === 'negativo' && !device && !topic && !from && !to, onClick: () => applyQuickFilter({ sentiment: 'negativo' }) },
        { text: 'Android', active: device === 'Android' && !sentiment && !topic && !from && !to, onClick: () => applyQuickFilter({ device: 'Android' }) },
        { text: 'iOS', active: device === 'iOS' && !sentiment && !topic && !from && !to, onClick: () => applyQuickFilter({ device: 'iOS' }) },
      ]} />
      <div className="interaction-filters" aria-label="Filtros de interacciones">
        <label>Dispositivo<select className={inputClass} value={device} onChange={event => setDevice(event.target.value)}><option value="">Todos</option>{devices.map(item => <option key={item.id_dispositivo} value={item.nombre}>{item.nombre}</option>)}</select></label>
        <label>Sentimiento<select className={inputClass} value={sentiment} onChange={event => setSentiment(event.target.value)}><option value="">Todos</option><option value="positivo">Positivo</option><option value="neutral">Neutral</option><option value="negativo">Negativo</option></select></label>
        <label className="interaction-topic-filter">Tema<input className={inputClass} type="search" value={topic} onChange={event => setTopic(event.target.value)} placeholder="Buscar tema…" /></label>
        <label>Desde<input className={inputClass} type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>Hasta<input className={inputClass} type="date" value={to} onChange={event => setTo(event.target.value)} /></label>
        <div className="interaction-filter-actions"><Button variant="ghost" onClick={clearFilters}>Limpiar</Button><Button onClick={exportCsv} disabled={!rows.length}>Exportar CSV</Button></div>
      </div>
      {error && <p role="alert" className="px-5 py-3 text-sm text-red-300">{error}</p>}
      <div className="table-scroll overflow-x-auto"><table className="w-full min-w-[780px] border-collapse text-left text-sm"><thead className="border-y border-slate-800 bg-slate-900/40 text-xs text-slate-500"><tr>{['Fecha', 'Usuario', 'Canal', 'Tema', 'Dispositivo', 'Sentimiento', 'Reacciones'].map(item => <th key={item} className="px-5 py-3 font-medium">{item}</th>)}</tr></thead><tbody className="divide-y divide-slate-800/70">{rows.map(item => <tr key={item.id_interaccion} tabIndex={0} onClick={event => openUser(event.currentTarget, item.id_usuario)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openUser(event.currentTarget, item.id_usuario) } }} aria-label={`Ver perfil de usuario ${item.id_usuario}`} className="interaction-row"><td className="whitespace-nowrap px-5 py-3.5 font-code text-xs text-slate-400">{item.fecha_hora ? new Date(item.fecha_hora).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</td><td className="px-5 py-3.5 text-slate-300">{item.id_usuario}</td><td className="px-5 py-3.5"><Badge tone="slate">{item.canal}</Badge></td><td className="px-5 py-3.5 text-slate-300">{item.tema}</td><td className="px-5 py-3.5 text-slate-400">{item.dispositivo ?? '—'}</td><td className={`px-5 py-3.5 font-code text-xs ${item.sentimiento >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>{item.sentimiento.toFixed(3)}</td><td className="px-5 py-3.5 font-code text-xs text-slate-400">{format.format(item.reacciones_recibidas)}</td></tr>)}</tbody></table>
        {!loading && !error && rows.length === 0 && <div className="px-5 py-10 text-center text-sm text-slate-400">Sin resultados</div>}
        {loading && <div role="status" className="px-5 py-5 text-center text-sm text-slate-500">Cargando interacciones…</div>}
      </div>
    </Card>
    {selectedUser && <div className="interaction-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedUser(null) }}>
      <section className="interaction-detail-panel" role="dialog" aria-modal="true" aria-labelledby="interaction-detail-title">
        <div className="interaction-detail-heading"><div><p className="text-xs font-semibold uppercase tracking-wider text-amber-300">Perfil de usuario</p><h2 id="interaction-detail-title" className="mt-1 text-xl font-semibold text-white">{profile?.alias || selectedUser}</h2></div><button ref={closeRef} type="button" className="interaction-close" onClick={() => setSelectedUser(null)}>Cerrar</button></div>
        {detailLoading && <p role="status" className="py-8 text-sm text-slate-400">Cargando perfil…</p>}
        {detailError && <p role="alert" className="py-5 text-sm text-red-300">{detailError}</p>}
        {profile && <><dl className="interaction-profile-grid">{[['Alias', profile.alias], ['País', profile.pais], ['Rango de edad', profile.rango_edad], ['Interés principal', profile.interes_principal], ['Plataforma principal', profile.plataforma_principal], ['Artista', profile.es_artista ? 'Sí' : 'No'], ['Estatus', profile.estatus], ['Consentimiento de datos', profile.consentimiento_datos ? 'Sí' : 'No']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl><div className="interaction-recent"><h3 className="mb-3 text-sm font-semibold text-slate-100">Interacciones recientes</h3>{recent.length ? <ul className="space-y-2">{recent.map(item => <li key={item.id_interaccion} className="interaction-recent-item"><div><p className="text-sm text-slate-200">{item.tema || 'Sin tema'}</p><p className="mt-1 text-xs text-slate-500">{item.fecha_hora ? new Date(item.fecha_hora).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : 'Fecha no disponible'} · {item.canal}</p></div><span className="font-code text-xs text-amber-300">{item.sentimiento.toFixed(3)}</span></li>)}</ul> : <p className="text-sm text-slate-500">Sin interacciones recientes.</p>}</div></>}
      </section>
    </div>}
  </>
}

function ExploreSection({ token, reducedMotion }: { token: string; reducedMotion: boolean }) {
  const [devices, setDevices] = useState<DeviceOption[]>([])
  const [rows, setRows] = useState<ExploreRow[]>([])
  const [groupBy, setGroupBy] = useState<ExploreGroupBy>('tema')
  const [device, setDevice] = useState('')
  const [sentiment, setSentiment] = useState('')
  const [topic, setTopic] = useState('')
  const [debouncedTopic, setDebouncedTopic] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiFetch<{ datos: DeviceOption[] }>('/datos/dispositivos', token)
      .then(result => { if (active) setDevices(result.datos) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los dispositivos.') })
    return () => { active = false }
  }, [token])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedTopic(topic.trim()), 400)
    return () => window.clearTimeout(timer)
  }, [topic])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ agrupar_por: groupBy })
    if (device) params.set('dispositivo', device)
    if (sentiment) params.set('sentimiento', sentiment)
    if (debouncedTopic) params.set('tema', debouncedTopic)
    if (from) params.set('desde', from)
    if (to) params.set('hasta', to)
    setLoading(true)
    setRows([])
    setError('')
    apiFetch<{ agrupar_por: ExploreGroupBy; datos: ExploreRow[] }>(`/dashboard/explorar?${params.toString()}`, token)
      .then(result => { if (active) setRows(result.datos) })
      .catch(reason => { if (active) { setRows([]); setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los datos de exploración.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, groupBy, device, sentiment, debouncedTopic, from, to])

  function clearFilters() {
    setDevice('')
    setSentiment('')
    setTopic('')
    setDebouncedTopic('')
    setFrom('')
    setTo('')
  }

  function exportCsv() {
    if (!rows.length) return
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const csv = [['categoria', 'total'].join(','), ...rows.map(row => [row.categoria, row.total].map(escape).join(','))].join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'explorar.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const inputClass = 'interaction-filter-control'
  function applyQuickQuestion(nextGroupBy: ExploreGroupBy, nextSentiment = '') {
    setGroupBy(nextGroupBy)
    setDevice('')
    setSentiment(nextSentiment)
    setTopic('')
    setDebouncedTopic('')
    setFrom('')
    setTo('')
  }

  function isQuickQuestionActive(expectedGroupBy: ExploreGroupBy, expectedSentiment = '') {
    return groupBy === expectedGroupBy && sentiment === expectedSentiment && !device && !topic && !from && !to
  }

  return <div className="explore-section space-y-4">
    <Card className="data-table-card overflow-hidden">
      <div className="interaction-card-heading flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div><h2 className="text-sm font-semibold text-slate-100">Explorar datos</h2><p className="mt-1 text-xs text-slate-500">Configura la agrupación y los filtros de tu consulta</p></div>
        <Badge>{loading ? 'Cargando' : `${rows.length} categorías`}</Badge>
      </div>
      <QuickQuestionRow label="Preguntas rápidas:" items={[
        { text: '¿Por qué canal hablan más?', active: isQuickQuestionActive('canal'), onClick: () => applyQuickQuestion('canal') },
        { text: '¿De qué se quejan?', active: isQuickQuestionActive('tema', 'negativo'), onClick: () => applyQuickQuestion('tema', 'negativo') },
        { text: '¿Qué temas gustan?', active: isQuickQuestionActive('tema', 'positivo'), onClick: () => applyQuickQuestion('tema', 'positivo') },
        { text: '¿Qué tipos de interacción hay?', active: isQuickQuestionActive('tipo'), onClick: () => applyQuickQuestion('tipo') },
        { text: '¿Desde qué dispositivo?', active: isQuickQuestionActive('dispositivo'), onClick: () => applyQuickQuestion('dispositivo') },
      ]} />
      <div className="interaction-filters explore-filters" aria-label="Filtros de exploración">
        <label>Agrupar por<select className={inputClass} value={groupBy} onChange={event => setGroupBy(event.target.value as ExploreGroupBy)}><option value="tema">Tema</option><option value="canal">Canal</option><option value="tipo">Tipo</option><option value="idioma">Idioma</option><option value="dispositivo">Dispositivo</option><option value="sentimiento">Sentimiento</option></select></label>
        <label>Dispositivo<select className={inputClass} value={device} onChange={event => setDevice(event.target.value)}><option value="">Todos</option>{devices.map(item => <option key={item.id_dispositivo} value={item.nombre}>{item.nombre}</option>)}</select></label>
        <label>Sentimiento<select className={inputClass} value={sentiment} onChange={event => setSentiment(event.target.value)}><option value="">Todos</option><option value="positivo">Positivo</option><option value="neutral">Neutral</option><option value="negativo">Negativo</option></select></label>
        <label className="interaction-topic-filter">Tema<input className={inputClass} type="search" value={topic} onChange={event => setTopic(event.target.value)} placeholder="Buscar tema…" /></label>
        <label>Desde<input className={inputClass} type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>Hasta<input className={inputClass} type="date" value={to} onChange={event => setTo(event.target.value)} /></label>
        <div className="interaction-filter-actions"><Button variant="ghost" onClick={clearFilters}>Limpiar</Button><Button onClick={exportCsv} disabled={!rows.length || loading}>Exportar CSV</Button></div>
      </div>
    </Card>
    {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200">{error}</div>}
    <div className="explore-results grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="chart-card min-w-0 p-5 sm:p-6">
        <ChartHeading title={`Total por ${groupBy}`} hint="Resultados de la consulta actual" />
        {loading ? <div role="status" className="grid h-64 place-items-center text-sm text-slate-500">Cargando datos…</div> : rows.length ? <div className="h-64 min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} layout="vertical" barCategoryGap="22%" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}><defs><linearGradient id="exploreBarGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B82F6" /><stop offset="100%" stopColor="#1E40AF" /></linearGradient><linearGradient id="exploreBarHighlight" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#60A5FA" /><stop offset="100%" stopColor="#2563EB" /></linearGradient></defs><CartesianGrid stroke="#1e293b" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="categoria" width={112} tickFormatter={(value: string) => value.length > 18 ? value.slice(0, 17) + '…' : value} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: 'rgba(96,165,250,0.45)' }} contentStyle={{ background: '#101a2a', border: '1px solid #263449', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} /><Bar dataKey="total" name="Total" fill="url(#exploreBarGradient)" activeBar={{ fill: 'url(#exploreBarHighlight)' }} isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[0, 6, 6, 0]}><LabelList dataKey="total" position="right" fill="#dbeafe" fontSize={11} /></Bar></BarChart></ResponsiveContainer></div> : <div className="grid h-64 place-items-center text-sm text-slate-500">Sin resultados</div>}
      </Card>
      <Card className="data-table-card min-w-0 overflow-hidden">
        <div className="interaction-card-heading px-5 py-4 sm:px-6"><h2 className="text-sm font-semibold text-slate-100">Detalle</h2><p className="mt-1 text-xs text-slate-500">Categoría y total</p></div>
        <div className="explore-table-scroll">
          <table className="w-full border-collapse text-left text-sm"><thead className="border-y border-slate-800 bg-slate-900/40 text-xs text-slate-500"><tr><th className="px-4 py-3 font-medium sm:px-5">Categoría</th><th className="w-24 px-4 py-3 text-right font-medium sm:px-5">Total</th></tr></thead><tbody className="divide-y divide-slate-800/70">{rows.map((row, index) => <tr key={`${row.categoria}-${index}`}><td className="break-words px-4 py-3 text-slate-300 sm:px-5">{row.categoria}</td><td className="px-4 py-3 text-right font-code text-xs text-blue-200 sm:px-5">{row.total}</td></tr>)}</tbody></table>
          {loading && <div role="status" className="px-5 py-5 text-center text-sm text-slate-500">Cargando datos…</div>}
          {!loading && !error && !rows.length && <div className="px-5 py-10 text-center text-sm text-slate-400">Sin resultados</div>}
        </div>
      </Card>
    </div>
  </div>
}

function ChartSkeleton({ title, hint, order, reducedMotion }: { title: string; hint: string; order: number; reducedMotion: boolean }) {
  return <Card style={{ '--stagger-index': order } as CSSProperties} className={`chart-card p-5 sm:p-6 ${reducedMotion ? '' : 'skeleton-card'}`}>
    <ChartHeading title={title} hint={hint} />
    <div className="skeleton-chart" aria-hidden="true"><span /><span /><span /><span /><span /></div>
  </Card>
}

function ChartHeading({ title, hint }: { title: string; hint: string }) {
  return <div className="mb-5 flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-slate-100">{title}</h2><p className="mt-1 text-xs text-slate-500">{hint}</p></div><BarChart3 size={17} className="text-slate-500" /></div>
}

function Dashboard({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [data, setData] = useState<DashboardPayload | null>(null)
  const [error, setError] = useState('')
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [connected, setConnected] = useState(false)
  const [reload, setReload] = useState(0)
  const [splashMounted, setSplashMounted] = useState(true)
  const [splashExiting, setSplashExiting] = useState(false)
  const [activeSection, setActiveSection] = useState<'resumen' | 'graficas' | 'tiempo-real' | 'interacciones' | 'explorar'>('resumen')
  const retries = useRef(0)
  const countUpPlayed = useRef<Record<string, { current: boolean }>>({})
  const reducedMotion = useReducedMotion()
  const metricRef = (name: string) => countUpPlayed.current[name] ?? (countUpPlayed.current[name] = { current: false })

  useEffect(() => {
    if (!data && !error) return
    if (reducedMotion || error) { setSplashMounted(false); return }
    setSplashExiting(true)
    const timer = window.setTimeout(() => setSplashMounted(false), 650)
    return () => window.clearTimeout(timer)
  }, [Boolean(data), error, reducedMotion])

  useEffect(() => {
    const logout = () => onLogout()
    window.addEventListener('auth:expired', logout)
    return () => window.removeEventListener('auth:expired', logout)
  }, [onLogout])

  useEffect(() => {
    let active = true
    setError('')
    Promise.all([
      apiFetch<Kpis>('/dashboard/kpis', token),
      apiFetch<{ datos: { nombre: string; total: number }[] }>('/dashboard/interacciones-por-dispositivo', token),
      apiFetch<{ datos: { pais: string; total: number }[] }>('/dashboard/usuarios-por-pais', token),
      apiFetch<{ datos: { fecha: string; total: number }[] }>('/dashboard/interacciones-por-fecha', token),
      apiFetch<{ datos: Interaction[] }>('/datos/interacciones?limit=10', token),
      apiFetch<{ datos: SentimientoRow[] }>('/dashboard/sentimiento-distribucion', token),
      apiFetch<{ datos: TemaRow[] }>('/dashboard/interacciones-por-tema', token),
      apiFetch<{ datos: EdadRow[] }>('/dashboard/usuarios-por-edad', token),
    ]).then(([kpis, devices, countries, dates, interactions, sentiment, topics, ages]) => {
      if (active) setData({ kpis, devices: devices.datos, countries: countries.datos.slice(0, 10), dates: dates.datos, interactions: interactions.datos, sentiment: sentiment.datos, topics: topics.datos.slice(0, 10), ages: ages.datos })
    }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los datos.') })
    return () => { active = false }
  }, [token, reload])

  useEffect(() => {
    let socket: WebSocket | null = null
    let timer: number | undefined
    let active = true
    function connect() {
      if (!active) return
      socket = new WebSocket(`${WS_URL}/ws/metricas?token=${encodeURIComponent(token)}`)
      socket.onopen = () => { if (active) { setConnected(true); retries.current = 0 } }
      socket.onmessage = event => {
        try {
          const message = JSON.parse(event.data) as { tipo: string; datos?: Kpis }
          if (message.tipo === 'kpis' && message.datos) { setData(current => current ? { ...current, kpis: message.datos! } : current); setLastUpdate(new Date()) }
        } catch { /* Ignore malformed frames and keep the live channel open. */ }
      }
      socket.onclose = event => {
        setConnected(false)
        if (active && event.code === 1008) { onLogout(); return }
        if (active) { const wait = Math.min(1000 * 2 ** retries.current, 12000); retries.current += 1; timer = window.setTimeout(connect, wait) }
      }
      socket.onerror = () => socket?.close()
    }
    connect()
    return () => { active = false; window.clearTimeout(timer); socket?.close() }
  }, [token, onLogout])

  const format = useMemo(() => new Intl.NumberFormat('es-MX'), [])
  const kpis = data?.kpis
  const sections = [
    { id: 'resumen' as const, label: 'Resumen', icon: Home },
    { id: 'graficas' as const, label: 'Gráficas', icon: BarChart3 },
    { id: 'tiempo-real' as const, label: 'Tiempo real', icon: Activity },
    { id: 'interacciones' as const, label: 'Interacciones', icon: MessageSquareText },
    { id: 'explorar' as const, label: 'Explorar', icon: SlidersHorizontal },
  ]
  return <>
    {!error && splashMounted && <div className={`dashboard-splash ${splashExiting ? 'dashboard-splash-exit' : ''}`} role="status" aria-live="polite">
      <div className="splash-brand"><div className="splash-logo"><Activity size={30} /></div><p>COMMUNITY <span>360</span></p></div>
      <div className="splash-progress" aria-hidden="true"><span /></div>
      <p className="splash-caption">Cargando panel...</p>
    </div>}
    <a href="#dashboard-main" className="skip-link">Saltar al contenido principal</a>
    <main id="dashboard-main" tabIndex={-1} className="dashboard-shell min-h-screen">
    <header className="dashboard-header sticky top-0 z-10 border-b border-slate-800/90 bg-[#080d18]/90 backdrop-blur-xl">
      <div className="dashboard-header-inner mx-auto flex max-w-[1440px] items-center justify-between px-4 py-4 sm:px-7 lg:px-10">
        <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-700 text-white"><Activity size={19} /></div><div><h1 className="text-sm font-bold tracking-[0.12em] text-white">COMMUNITY 360</h1><p className="mt-0.5 hidden text-xs text-slate-500 sm:block">Panel de comunidad</p></div></div>
        <div className="flex items-center gap-3"><Badge tone={connected ? 'blue' : 'slate'}>{connected ? <><Wifi size={13} className="mr-1.5" />En vivo</> : <><WifiOff size={13} className="mr-1.5" />Reconectando</>}</Badge><Button variant="ghost" ariaLabel="Cerrar sesión" onClick={onLogout}><LogOut size={15} /><span className="hidden sm:inline">Cerrar sesión</span></Button></div>
      </div>
    </header>
    <div className="dashboard-layout">
    <aside className="dashboard-sidebar" aria-label="Navegación principal">
      <p className="sidebar-label">Panel</p>
      <nav className="section-nav">
        {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setActiveSection(id)} aria-current={activeSection === id ? 'page' : undefined} className={`section-nav-item ${activeSection === id ? 'section-nav-active' : ''}`}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></button>)}
      </nav>
      <div className="sidebar-status"><span className={`live-indicator h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-slate-600'}`} /><span>{connected ? 'Canal conectado' : 'Reconectando canal'}</span></div>
    </aside>
    <div className="dashboard-content px-4 py-7 sm:px-7 sm:py-9 lg:px-10">
      <section key={activeSection} className="section-panel" aria-label={sections.find(section => section.id === activeSection)?.label}>
      {activeSection === 'resumen' && <div className="dashboard-intro mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow text-sm text-blue-300">COMMUNITY 360 <span aria-hidden="true">/</span> RESUMEN</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">La actividad de tu comunidad</h2><p className="mt-2 text-sm text-slate-400">Indicadores y conversaciones recientes de la plataforma.</p></div><Button variant="ghost" onClick={() => setReload(value => value + 1)}>Actualizar datos</Button></div>}
      {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200"><span>{error}</span><button onClick={() => setReload(value => value + 1)} className="cursor-pointer font-semibold text-white underline underline-offset-4">Reintentar</button></div>}
      {activeSection === 'resumen' && <>
      <div className="metric-grid grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {!data && !error ? <>
          <Metric played={metricRef("Usuarios")} title="Usuarios" value={null} detail="" icon={<Users size={18} />} loading order={0} />
          <Metric played={metricRef("Interacciones")} title="Interacciones" value={null} detail="" icon={<MessageSquareText size={18} />} loading order={1} />
          <Metric played={metricRef("Dispositivos")} title="Dispositivos" value={null} detail="" icon={<Radio size={18} />} loading order={2} />
          <Metric played={metricRef("Consentimiento")} title="Consentimiento" value={null} detail="" icon={<LockKeyhole size={18} />} accent="amber" loading order={3} />
        </> : <>
          <Metric played={metricRef("Usuarios")} title="Usuarios" value={kpis?.total_usuarios ?? null} detail="Usuarios registrados" icon={<Users size={18} />} order={0} reducedMotion={reducedMotion} />
          <Metric played={metricRef("Interacciones")} title="Interacciones" value={kpis?.total_interacciones ?? null} detail="Registros en la plataforma" icon={<MessageSquareText size={18} />} order={1} reducedMotion={reducedMotion} />
          <Metric played={metricRef("Dispositivos")} title="Dispositivos" value={kpis?.total_dispositivos ?? null} detail="Dispositivos registrados" icon={<Radio size={18} />} order={2} reducedMotion={reducedMotion} />
          <Metric played={metricRef("Consentimiento")} title="Consentimiento" value={kpis?.porcentaje_consentimiento ?? null} detail={kpis ? `${format.format(kpis.usuarios_con_consentimiento)} usuarios` : 'Usuarios con consentimiento'} icon={<LockKeyhole size={18} />} accent="amber" order={3} reducedMotion={reducedMotion} />
        </>}
      </div>
      <div className="metric-grid mt-3 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {!data && !error ? <Metric played={metricRef("Sentimiento promedio")} title="Sentimiento promedio" value={null} detail="" icon={<Activity size={18} />} accent="amber" loading order={4} /> : <Metric played={metricRef("Sentimiento promedio")} title="Sentimiento promedio" value={kpis?.sentimiento_promedio ?? null} detail="Promedio de interacciones" icon={<Activity size={18} />} accent="amber" order={4} reducedMotion={reducedMotion} />}
        <Card style={{ '--stagger-index': 5 } as CSSProperties} className="live-card reveal-card col-span-2 flex items-center justify-between gap-4 p-5 sm:col-span-1 lg:col-span-3"><div><div className="flex items-center gap-2 text-sm text-slate-400"><span className={`live-indicator h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-slate-600'}`} />Datos en vivo</div><p key={lastUpdate?.getTime() ?? 0} className="live-count mt-2 font-code text-3xl font-medium text-white">{lastUpdate ? lastUpdate.toLocaleTimeString('es-MX') : '—'}</p><p className="mt-1 text-xs text-slate-500">{connected ? 'Última actualización desde la base de datos' : 'Reconectando con el servidor…'}</p></div><div className="hidden h-16 w-16 place-items-center rounded-full border border-blue-500/20 bg-blue-500/5 text-blue-300 sm:grid"><Activity size={25} /></div></Card>
      </div>
      </>}
      {(activeSection === 'graficas' || activeSection === 'tiempo-real') && <div className="chart-grid mt-7 grid gap-4 lg:grid-cols-2">
        {activeSection === 'graficas' && (!data && !error ? <>
          <ChartSkeleton title="Interacciones por dispositivo" hint="Distribución por dispositivo" order={6} reducedMotion={reducedMotion} />
          <ChartSkeleton title="Usuarios por país" hint="Los diez países con más usuarios" order={7} reducedMotion={reducedMotion} />
          <ChartSkeleton title="Interacciones por fecha" hint="Actividad diaria registrada" order={8} reducedMotion={reducedMotion} />
          <ChartSkeleton title="Distribución de sentimiento" hint="Interacciones por categoría" order={9} reducedMotion={reducedMotion} />
          <ChartSkeleton title="Interacciones por tema (top 10)" hint="Temas con más interacciones" order={10} reducedMotion={reducedMotion} />
          <ChartSkeleton title="Usuarios por rango de edad" hint="Distribución de usuarios registrados" order={11} reducedMotion={reducedMotion} />
        </> : <>
          <Card style={{ '--stagger-index': 6 } as CSSProperties} className="chart-card reveal-card p-5 sm:p-6"><ChartHeading title="Interacciones por dispositivo" hint="Distribución por dispositivo" />{data && data.devices.length ? <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.devices} barCategoryGap="22%" margin={{ top: 16, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="deviceBarGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B82F6" /><stop offset="100%" stopColor="#1E40AF" /></linearGradient><linearGradient id="deviceBarHighlight" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#60A5FA" /><stop offset="100%" stopColor="#2563EB" /></linearGradient></defs><CartesianGrid stroke="#1e293b" vertical={false} /><XAxis dataKey="nombre" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} tickMargin={8} /><YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: 'rgba(96,165,250,0.45)' }} contentStyle={{ background: '#101a2a', border: '1px solid #263449', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} /><Bar dataKey="total" name="Interacciones" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[6, 6, 0, 0]}>{data.devices.map((device, i) => <Cell key={i} fill={device.total === Math.max(...data.devices.map(item => item.total)) ? 'url(#deviceBarHighlight)' : 'url(#deviceBarGradient)'} />)}<LabelList dataKey="total" position="top" fill="#dbeafe" fontSize={11} /></Bar></BarChart></ResponsiveContainer></div> : <EmptyChart loaded={!!data} />}</Card>
          <Card style={{ '--stagger-index': 7 } as CSSProperties} className="chart-card reveal-card p-5 sm:p-6"><ChartHeading title="Usuarios por país" hint="Los diez países con más usuarios" />{data && data.countries.length ? <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.countries} layout="vertical" barCategoryGap="22%" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}><defs><linearGradient id="countryBarGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B82F6" /><stop offset="100%" stopColor="#1E40AF" /></linearGradient></defs><CartesianGrid stroke="#1e293b" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="pais" width={94} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: 'rgba(96,165,250,0.45)' }} contentStyle={{ background: '#101a2a', border: '1px solid #263449', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} /><Bar dataKey="total" name="Usuarios" fill="url(#countryBarGradient)" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[0, 6, 6, 0]}><LabelList dataKey="total" position="right" fill="#dbeafe" fontSize={11} /></Bar></BarChart></ResponsiveContainer></div> : <EmptyChart loaded={!!data} />}</Card>
          <Card style={{ '--stagger-index': 8 } as CSSProperties} className="chart-card reveal-card p-5 sm:p-6"><ChartHeading title="Interacciones por fecha" hint="Actividad diaria registrada" />{data && data.dates.length ? <div className="h-64"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.dates} margin={{ top: 8, right: 2, left: -22, bottom: 0 }}><defs><linearGradient id="dateFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B82F6" stopOpacity={0.3} /><stop offset="95%" stopColor="#3B82F6" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#1e293b" vertical={false} /><XAxis dataKey="fecha" tickFormatter={formatChartDate} interval="preserveStartEnd" tick={{ fill: '#94a3b8', fontSize: 9 }} axisLine={false} tickLine={false} tickMargin={8} minTickGap={8} /><YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: 'rgba(96,165,250,0.45)' }} contentStyle={{ background: '#101a2a', border: '1px solid #263449', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} /><Area type="monotone" dataKey="total" name="Interacciones" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" stroke="#3B82F6" strokeWidth={2} fill="url(#dateFill)" /></AreaChart></ResponsiveContainer></div> : <EmptyChart loaded={!!data} />}</Card>
          <Card style={{ '--stagger-index': 9 } as CSSProperties} className="chart-card reveal-card p-5 sm:p-6"><ChartHeading title="Distribución de sentimiento" hint="Interacciones por categoría" />{data && data.sentiment.length ? <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.sentiment} barCategoryGap="22%" margin={{ top: 16, right: 12, left: -18, bottom: 0 }}><CartesianGrid stroke="#1e293b" vertical={false} /><XAxis dataKey="categoria" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} tickMargin={8} /><YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: 'rgba(96,165,250,0.45)' }} contentStyle={{ background: '#101a2a', border: '1px solid #263449', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} /><Bar dataKey="total" name="Interacciones" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[6, 6, 0, 0]}>{data.sentiment.map(item => <Cell key={item.categoria} fill={item.categoria === 'positivo' ? '#22C55E' : item.categoria === 'neutral' ? '#64748B' : '#EF4444'} />)}<LabelList dataKey="total" position="top" fill="#dbeafe" fontSize={11} /></Bar></BarChart></ResponsiveContainer></div> : <EmptyChart loaded={!!data} />}</Card>
          <Card style={{ '--stagger-index': 10 } as CSSProperties} className="chart-card reveal-card p-5 sm:p-6"><ChartHeading title="Interacciones por tema (top 10)" hint="Temas con más interacciones" />{data && data.topics.length ? <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.topics} layout="vertical" barCategoryGap="22%" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}><defs><linearGradient id="topicBarGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B82F6" /><stop offset="100%" stopColor="#1E40AF" /></linearGradient></defs><CartesianGrid stroke="#1e293b" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="tema" width={132} tickFormatter={(value: string) => value.length > 18 ? value.slice(0, 17) + '…' : value} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: 'rgba(96,165,250,0.45)' }} contentStyle={{ background: '#101a2a', border: '1px solid #263449', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} /><Bar dataKey="total" name="Interacciones" fill="url(#topicBarGradient)" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[0, 6, 6, 0]}><LabelList dataKey="total" position="right" fill="#dbeafe" fontSize={11} /></Bar></BarChart></ResponsiveContainer></div> : <EmptyChart loaded={!!data} />}</Card>
          <Card style={{ '--stagger-index': 11 } as CSSProperties} className="chart-card reveal-card p-5 sm:p-6"><ChartHeading title="Usuarios por rango de edad" hint="Distribución de usuarios registrados" />{data && data.ages.length ? <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.ages} barCategoryGap="22%" margin={{ top: 16, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="ageBarGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3B82F6" /><stop offset="100%" stopColor="#1E40AF" /></linearGradient></defs><CartesianGrid stroke="#1e293b" vertical={false} /><XAxis dataKey="rango_edad" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} tickMargin={8} /><YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: 'rgba(96,165,250,0.45)' }} contentStyle={{ background: '#101a2a', border: '1px solid #263449', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} /><Bar dataKey="total" name="Usuarios" fill="url(#ageBarGradient)" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[6, 6, 0, 0]}><LabelList dataKey="total" position="top" fill="#dbeafe" fontSize={11} /></Bar></BarChart></ResponsiveContainer></div> : <EmptyChart loaded={!!data} />}</Card>
        </>)}
        {activeSection === 'tiempo-real' && <Card className="chart-card live-feed-card p-5 sm:p-6 lg:col-span-2"><div className="mb-5 flex items-start justify-between"><div><h2 className="text-sm font-semibold text-slate-100">Indicadores en vivo</h2><p className="mt-1 text-xs text-slate-500">Datos reales de la base, actualizados cada pocos segundos</p></div><Badge tone={connected ? 'blue' : 'amber'}>{connected ? 'Conectado' : 'Reconectando'}</Badge></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-lg border border-slate-800/80 bg-[#09111e] px-4 py-3"><p className="text-xs text-slate-500">Usuarios</p><p className="mt-1 font-code text-2xl text-white">{kpis ? format.format(kpis.total_usuarios) : '—'}</p></div><div className="rounded-lg border border-slate-800/80 bg-[#09111e] px-4 py-3"><p className="text-xs text-slate-500">Interacciones</p><p className="mt-1 font-code text-2xl text-white">{kpis ? format.format(kpis.total_interacciones) : '—'}</p></div><div className="rounded-lg border border-slate-800/80 bg-[#09111e] px-4 py-3"><p className="text-xs text-slate-500">Consentimiento</p><p className="mt-1 font-code text-2xl text-white">{kpis ? `${kpis.porcentaje_consentimiento}%` : '—'}</p></div><div className="rounded-lg border border-slate-800/80 bg-[#09111e] px-4 py-3"><p className="text-xs text-slate-500">Sentimiento</p><p className="mt-1 font-code text-2xl text-white">{kpis ? kpis.sentimiento_promedio : '—'}</p></div></div><p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><span className={`live-indicator h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-slate-600'}`} />Última actualización: {lastUpdate ? lastUpdate.toLocaleTimeString('es-MX') : '—'}</p></Card>}
      </div>}
      {activeSection === 'interacciones' && <InteractionsSection token={token} format={format} />}
      {activeSection === 'explorar' && <ExploreSection token={token} reducedMotion={reducedMotion} />}
      <footer className="mt-8 flex items-center justify-between border-t border-slate-800/70 pt-4 text-xs text-slate-600"><span>COMMUNITY 360</span><span>Datos conectados a la API</span></footer>
      </section>
    </div>
    </div>
    </main>
  </>
}

function formatChartDate(value: string) {
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short' }).format(date).replace('.', '')
}

function EmptyChart({ loaded }: { loaded: boolean }) {
  return <div className="grid h-64 place-items-center text-sm text-slate-500">{loaded ? 'Sin datos disponibles.' : 'Cargando datos…'}</div>
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); setToken(null) }, [])
  return token ? <Dashboard token={token} onLogout={logout} /> : <Login onLogin={setToken} />
}
