// Sección "Calidad de datos": explica en lenguaje simple la cobertura de la carga
// ETL (última corrida) — cuántos registros llegaron, cuántos se aceptaron, qué se
// limpió y por qué se rechazaron los demás. Datos REALES de bitacora_carga y
// cuarentena_interacciones.
import { useEffect, useState } from 'react'
import { apiFetch, clearPrefetchedData, getPrefetchedData, type CalidadPayload } from '../lib/api'
import { formatMotivo } from '../lib/labels'
import { Card, EmptyChart } from '../shared'

const nf = new Intl.NumberFormat('es-MX')

export default function QualitySection({ token }: { token: string; reducedMotion: boolean }) {
  const [data, setData] = useState<CalidadPayload | null>(() => getPrefetchedData<CalidadPayload>('/dashboard/calidad', token))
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
  const limpieza = data?.limpieza
  const totalRechazos = data?.rechazos_por_motivo.reduce((sum, r) => sum + r.total, 0) ?? 0

  const tarjetas = t ? [
    { label: 'Recibidos', value: t.recibidos, hint: 'Filas que llegaron del origen', color: 'text-white' },
    { label: 'Aceptados', value: t.aceptados, hint: 'Pasaron la limpieza y se guardaron', color: 'text-emerald-300' },
    { label: 'Rechazados', value: t.rechazados, hint: 'No cumplieron y quedaron fuera', color: 'text-rose-300' },
  ] : []

  return <div className="mt-7">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="section-eyebrow text-sm text-emerald-300">COMMUNITY 360 <span aria-hidden="true">/</span> CALIDAD DE DATOS</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Qué tan completa es la carga</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">Cuántos registros llegaron del origen, cuántos se aceptaron al limpiarlos y por qué se rechazaron los demás. Son los números reales de la última carga del ETL.</p>
      </div>
      <button type="button" onClick={() => { clearPrefetchedData(); setReload(v => v + 1) }} className="text-xs font-semibold text-emerald-300 hover:text-emerald-200">Actualizar</button>
    </div>

    {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200"><span>{error}</span><button onClick={() => setReload(v => v + 1)} className="font-semibold text-white underline underline-offset-4">Reintentar</button></div>}

    {t ? <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tarjetas.map(c => <Card key={c.label} className="reveal-card p-5">
          <p className={`font-code text-3xl font-semibold ${c.color}`}>{nf.format(c.value)}</p>
          <p className="mt-1 text-sm font-medium text-slate-200">{c.label}</p>
          <p className="mt-0.5 text-xs text-slate-500">{c.hint}</p>
        </Card>)}
      </div>

      <Card className="reveal-card mt-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-100">Aceptación de la carga</p>
          <p className="font-code text-xl font-semibold text-emerald-300">{t.porcentaje_aceptacion}%</p>
        </div>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-rose-500/25" role="img" aria-label={`${t.porcentaje_aceptacion}% aceptados`}>
          <span className="block h-full bg-emerald-500" style={{ width: `${Math.min(100, t.porcentaje_aceptacion)}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />Aceptados {nf.format(t.aceptados)}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-500" />Rechazados {nf.format(t.rechazados)}</span>
        </div>
        <p className="mt-3 text-sm text-slate-400">De <span className="font-semibold text-white">{nf.format(t.recibidos)}</span> registros recibidos se aceptaron <span className="font-semibold text-emerald-300">{nf.format(t.aceptados)}</span>; los otros <span className="font-semibold text-rose-300">{nf.format(t.rechazados)}</span> se rechazaron por no cumplir las reglas de limpieza.</p>
      </Card>

      <Card className="reveal-card mt-4 p-5 sm:p-6">
        <p className="text-sm font-semibold text-slate-100">Por qué se rechazaron</p>
        <p className="mt-1 text-xs text-slate-500">Motivo de cada registro que quedó en cuarentena</p>
        {data && data.rechazos_por_motivo.length ? <ul className="mt-4 space-y-3">
          {data.rechazos_por_motivo.map(r => {
            const pct = totalRechazos ? Math.round((r.total / totalRechazos) * 100) : 0
            return <li key={r.motivo}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-slate-200">{formatMotivo(r.motivo)}</span>
                <span className="shrink-0 text-sm text-slate-400"><span className="font-code font-semibold text-rose-300">{nf.format(r.total)}</span> · {pct}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800"><span className="block h-full rounded-full bg-rose-500" style={{ width: `${pct}%` }} /></div>
            </li>
          })}
        </ul> : <p className="mt-4 text-sm text-slate-500">No hay registros en cuarentena.</p>}
      </Card>

      {limpieza && <Card className="reveal-card mt-4 p-5 sm:p-6">
        <p className="text-sm font-semibold text-slate-100">Qué se corrigió durante la limpieza</p>
        <p className="mt-1 text-xs text-slate-500">Ajustes del ETL antes de guardar los datos</p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800/80 bg-[var(--surface)] p-4"><p className="font-code text-2xl font-semibold text-white">{nf.format(limpieza.duplicados_eliminados)}</p><p className="mt-1 text-xs text-slate-400">Duplicados eliminados</p></div>
          <div className="rounded-xl border border-slate-800/80 bg-[var(--surface)] p-4"><p className="font-code text-2xl font-semibold text-white">{nf.format(limpieza.nulos_normalizados)}</p><p className="mt-1 text-xs text-slate-400">Valores vacíos normalizados</p></div>
          <div className="rounded-xl border border-slate-800/80 bg-[var(--surface)] p-4"><p className="font-code text-2xl font-semibold text-white">{nf.format(limpieza.sin_ubicacion_por_consentimiento)}</p><p className="mt-1 text-xs text-slate-400">Sin ubicación por privacidad</p></div>
        </div>
      </Card>}
    </> : !error && <EmptyChart loaded={!!data} />}
  </div>
}
