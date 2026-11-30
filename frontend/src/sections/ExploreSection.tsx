// Sección "Explorar". Importa recharts, por eso se carga en diferido (React.lazy).
import { formatTopic } from '../lib/labels'
import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { apiFetch, type ExploreGroupBy, type ExploreRow } from '../lib/api'
import { Badge, Button, Card, ChartHeading, QuickQuestionRow, type DeviceOption } from '../shared'

export default function ExploreSection({ token, reducedMotion, initialSentiment = '' }: { token: string; reducedMotion: boolean; initialSentiment?: string }) {
  const [devices, setDevices] = useState<DeviceOption[]>([])
  const [rows, setRows] = useState<ExploreRow[]>([])
  const [groupBy, setGroupBy] = useState<ExploreGroupBy>('tema')
  const [device, setDevice] = useState('')
  const [sentiment, setSentiment] = useState(initialSentiment)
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

  const categoryLabel = (value: string) => groupBy === 'tema' ? formatTopic(value) : value === 'sin_valoracion' ? 'Sin valoración' : value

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
    const escape = (value: unknown) => {
      const raw = String(value ?? '')
      const safe = /^[\s\u0000-\u001f]*[=+@\-]/.test(raw) ? `'${raw}` : raw
      return `"${safe.replace(/"/g, '""')}"`
    }
    const csv = [['Categoría', 'Total'].join(','), ...rows.map(row => [row.categoria, row.total].map(escape).join(','))].join('\r\n')
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' })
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
        { text: 'Temas con interacciones negativas', active: isQuickQuestionActive('tema', 'negativo'), onClick: () => applyQuickQuestion('tema', 'negativo') },
        { text: '¿Qué temas gustan?', active: isQuickQuestionActive('tema', 'positivo'), onClick: () => applyQuickQuestion('tema', 'positivo') },
        { text: '¿Qué tipos de interacción hay?', active: isQuickQuestionActive('tipo'), onClick: () => applyQuickQuestion('tipo') },
        { text: '¿Desde qué dispositivo?', active: isQuickQuestionActive('dispositivo'), onClick: () => applyQuickQuestion('dispositivo') },
      ]} />
      <div className="interaction-filters explore-filters" aria-label="Filtros de exploración">
        <label>Agrupar por<select className={inputClass} value={groupBy} onChange={event => setGroupBy(event.target.value as ExploreGroupBy)}><option value="tema">Tema</option><option value="canal">Canal</option><option value="tipo">Tipo</option><option value="idioma">Idioma</option><option value="dispositivo">Dispositivo</option><option value="sentimiento">Sentimiento</option></select></label>
        <label>Dispositivo<select className={inputClass} value={device} onChange={event => setDevice(event.target.value)}><option value="">Todos</option>{devices.map(item => <option key={item.id_dispositivo} value={item.nombre}>{item.nombre}</option>)}</select></label>
        <label>Sentimiento<select className={inputClass} value={sentiment} onChange={event => setSentiment(event.target.value)}><option value="">Todos</option><option value="positivo">Positivo</option><option value="neutral">Neutral</option><option value="sin_valoracion">Sin valoración</option><option value="negativo">Negativo</option></select></label>
        <label className="interaction-topic-filter">Tema<input className={inputClass} type="search" value={topic} onChange={event => setTopic(event.target.value)} placeholder="Buscar tema…" /></label>
        <label>Desde<input className={inputClass} type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>Hasta<input className={inputClass} type="date" value={to} onChange={event => setTo(event.target.value)} /></label>
        <div className="interaction-filter-actions"><Button variant="ghost" onClick={clearFilters}>Limpiar</Button><Button onClick={exportCsv} disabled={!rows.length || loading}>Exportar CSV</Button></div>
      </div>
    </Card>
    {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200">{error}</div>}
    <div className="explore-results grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="chart-card min-w-0 p-5 sm:p-6">
        <ChartHeading title={`Interacciones por ${groupBy}`} hint="Resultados de la consulta actual" />
        {loading ? <div role="status" className="grid h-64 place-items-center text-sm text-slate-500">Cargando datos…</div> : rows.length ? <div className="min-w-0" style={{ height: Math.max(288, rows.length * 42) }}><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} layout="vertical" barCategoryGap="22%" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}><defs><linearGradient id="exploreBarGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" /><stop offset="100%" stopColor="#8BC8A7" /></linearGradient><linearGradient id="exploreBarHighlight" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent-hover)" /><stop offset="100%" stopColor="var(--border-active)" /></linearGradient></defs><CartesianGrid stroke="var(--border)" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="categoria" interval={0} width={150} tickFormatter={categoryLabel} tick={{ fill: 'var(--text-2)', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip labelFormatter={value => categoryLabel(String(value))} cursor={{ fill: 'rgba(23, 109, 82,0.45)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border-active)', borderRadius: 8, color: 'var(--text)' }} labelStyle={{ color: 'var(--text)', fontWeight: 600 }} itemStyle={{ color: 'var(--text)' }} /><Bar dataKey="total" name="Interacciones" fill="url(#exploreBarGradient)" activeBar={{ fill: 'url(#exploreBarHighlight)' }} isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[0, 6, 6, 0]}><LabelList dataKey="total" position="right" fill="var(--text)" fontSize={11} /></Bar></BarChart></ResponsiveContainer></div> : <div className="grid h-64 place-items-center text-sm text-slate-500">Sin resultados</div>}
      </Card>
      <Card className="data-table-card min-w-0 overflow-hidden">
        <div className="interaction-card-heading px-5 py-4 sm:px-6"><h2 className="text-sm font-semibold text-slate-100">Detalle</h2><p className="mt-1 text-xs text-slate-500">{groupBy === 'tema' ? 'Tema e interacciones' : 'Categoría e interacciones'}</p></div>
        <div className="explore-table-scroll">
          <table className="w-full border-collapse text-left text-sm"><thead className="border-y border-slate-800 bg-slate-900/40 text-xs text-slate-500"><tr><th className="px-4 py-3 font-medium sm:px-5">{groupBy === 'tema' ? 'Tema' : 'Categoría'}</th><th className="w-24 px-4 py-3 text-right font-medium sm:px-5">Interacciones</th></tr></thead><tbody className="divide-y divide-slate-800/70">{rows.map((row, index) => <tr key={`${row.categoria}-${index}`}><td className="break-words px-4 py-3 text-slate-300 sm:px-5">{categoryLabel(row.categoria)}</td><td className="px-4 py-3 text-right font-code text-xs text-emerald-200 sm:px-5">{row.total}</td></tr>)}</tbody></table>
          {loading && <div role="status" className="px-5 py-5 text-center text-sm text-slate-500">Cargando datos…</div>}
          {!loading && !error && !rows.length && <div className="px-5 py-10 text-center text-sm text-slate-400">Sin resultados</div>}
        </div>
      </Card>
    </div>
  </div>
}
