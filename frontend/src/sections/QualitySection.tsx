// Sección "Calidad de datos": explica en lenguaje simple la cobertura de la carga
// ETL — cuántos registros llegaron, cuántos se aceptaron y por qué se rechazaron
// los demás. Datos REALES de bitacora_carga y cuarentena_interacciones.
import { type CSSProperties, useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { apiFetch, type CalidadPayload } from '../lib/api'
import { Card, ChartHeading, EmptyChart } from '../shared'

const nf = new Intl.NumberFormat('es-MX')

export default function QualitySection({ token, reducedMotion }: { token: string; reducedMotion: boolean }) {
  const [data, setData] = useState<CalidadPayload | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const init = { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) }
    setError('')
    apiFetch<CalidadPayload>('/dashboard/calidad', token, init)
      .then(payload => { if (!controller.signal.aborted) setData(payload) })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudo cargar la calidad de datos.') })
    return () => controller.abort()
  }, [token, reload])

  const t = data?.totales
  const tarjetas = t ? [
    { label: 'Recibidos', value: t.recibidos, hint: 'Filas que llegaron del origen', color: 'text-white' },
    { label: 'Aceptados', value: t.aceptados, hint: 'Pasaron la limpieza y se guardaron', color: 'text-emerald-300' },
    { label: 'Transformados', value: t.transformados, hint: 'Se ajustaron durante la carga', color: 'text-sky-300' },
    { label: 'Rechazados', value: t.rechazados, hint: 'Quedaron en cuarentena', color: 'text-rose-300' },
  ] : []

  return <div className="mt-7">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="section-eyebrow text-sm text-emerald-300">COMMUNITY 360 <span aria-hidden="true">/</span> CALIDAD DE DATOS</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Qué tan completa es la carga</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">Cuántos registros llegaron del origen, cuántos se aceptaron al limpiarlos y por qué se rechazaron los demás. Son los números reales de la bitácora del ETL.</p>
      </div>
      <button type="button" onClick={() => setReload(v => v + 1)} className="text-xs font-semibold text-emerald-300 hover:text-emerald-200">Actualizar</button>
    </div>

    {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200"><span>{error}</span><button onClick={() => setReload(v => v + 1)} className="font-semibold text-white underline underline-offset-4">Reintentar</button></div>}

    {t ? <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tarjetas.map(c => <Card key={c.label} className="reveal-card p-4">
          <p className={`font-code text-2xl font-semibold ${c.color}`}>{nf.format(c.value)}</p>
          <p className="mt-1 text-xs font-medium text-slate-200">{c.label}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{c.hint}</p>
        </Card>)}
      </div>

      <Card className="reveal-card mt-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-100">Aceptación de la carga</p>
          <p className="font-code text-xl font-semibold text-emerald-300">{t.porcentaje_aceptacion}%</p>
        </div>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-800" role="img" aria-label={`${t.porcentaje_aceptacion}% aceptados`}>
          <span className="block h-full bg-emerald-500" style={{ width: `${Math.min(100, t.porcentaje_aceptacion)}%` }} />
        </div>
        <p className="mt-3 text-sm text-slate-400">De <span className="font-semibold text-white">{nf.format(t.recibidos)}</span> registros recibidos se aceptaron <span className="font-semibold text-emerald-300">{nf.format(t.aceptados)}</span>; los otros <span className="font-semibold text-rose-300">{nf.format(t.rechazados)}</span> se rechazaron y quedaron en cuarentena por no cumplir las reglas de limpieza.</p>
      </Card>

      <Card style={{ '--stagger-index': 1 } as CSSProperties} className="chart-card reveal-card mt-4 p-5 sm:p-6">
        <ChartHeading title="Por qué se rechazaron" hint="Motivo de cada registro en cuarentena" />
        {data && data.rechazos_por_motivo.length ? <div style={{ height: Math.max(240, data.rechazos_por_motivo.length * 44) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.rechazos_por_motivo} layout="vertical" barCategoryGap="24%" margin={{ top: 0, right: 34, left: 0, bottom: 0 }}>
              <defs><linearGradient id="motivoBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E78080" /><stop offset="100%" stopColor="#5A2B2B" /></linearGradient></defs>
              <CartesianGrid stroke="#243029" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: '#75867D', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="motivo" interval={0} width={180} tick={{ fill: '#9EADA4', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'rgba(231,128,128,0.25)' }} contentStyle={{ background: '#19251E', border: '1px solid #5A2B2B', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} />
              <Bar dataKey="total" name="Registros" fill="url(#motivoBar)" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" radius={[0, 6, 6, 0]}><LabelList dataKey="total" position="right" fill="#F3CFCF" fontSize={11} /></Bar>
            </BarChart>
          </ResponsiveContainer>
        </div> : <div className="grid h-40 place-items-center text-sm text-slate-500">{data ? 'No hay registros en cuarentena.' : 'Cargando datos…'}</div>}
      </Card>
    </> : !error && <EmptyChart loaded={!!data} />}
  </div>
}
