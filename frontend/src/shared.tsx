// Componentes y utilidades compartidos. NO importa recharts, por eso puede
// cargarse en el bundle inicial sin arrastrar las gráficas.
import { type CSSProperties, type ReactNode } from 'react'
import { BarChart3 } from 'lucide-react'
import type { EdadRow, EstatusRow, TemaRow } from './lib/api'

export type DeviceOption = { id_dispositivo: string | number; nombre: string }

export type DashboardPayload = {
  summary: { interacciones: number; participantes: number; valoradas: number; negativas: number; positivas: number; neutrales: number; sin_valoracion: number; porcentaje_negativas: number | null }
  dates: { fecha: string; total: number }[]
  statuses: EstatusRow[]
}

export type ChartPayload = {
  devices: { nombre: string; total: number }[]
  countries: { pais: string; total: number }[]
  topics: TemaRow[]
  ages: EdadRow[]
}

type ButtonProps = { children: ReactNode; onClick?: () => void; type?: 'button' | 'submit'; variant?: 'primary' | 'ghost'; disabled?: boolean; ariaLabel?: string }
export function Button({ children, onClick, type = 'button', variant = 'primary', disabled, ariaLabel }: ButtonProps) {
  return <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel} className={`ui-button inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 disabled:cursor-not-allowed disabled:opacity-50 ${variant === 'primary' ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'border border-slate-700 bg-slate-900/70 text-slate-200 hover:border-slate-500 hover:bg-slate-800'}`}>
    {children}
  </button>
}

export function Card({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <section style={style} className={`dashboard-card rounded-2xl border border-slate-800/80 bg-[#141E19] ${className}`}>{children}</section>
}

export function Badge({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'amber' | 'slate' }) {
  const tones = { blue: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300', amber: 'border-amber-500/25 bg-amber-500/10 text-amber-300', slate: 'border-slate-700 bg-slate-800/70 text-slate-400' }
  return <span className={`inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>
}

export function QuickQuestionRow({ label, items }: { label: string; items: { text: string; active: boolean; onClick: () => void }[] }) {
  return <div className="quick-questions" aria-label={label}>
    <span className="quick-questions-label">{label}</span>
    <div className="quick-questions-chips">
      {items.map(item => <button key={item.text} type="button" className={`quick-question-chip${item.active ? ' is-active' : ''}`} aria-pressed={item.active} onClick={item.onClick}>{item.text}</button>)}
    </div>
  </div>
}

export function ChartHeading({ title, hint }: { title: string; hint: string }) {
  return <div className="mb-5 flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-slate-100">{title}</h2><p className="mt-1 text-xs text-slate-500">{hint}</p></div><BarChart3 size={17} className="text-slate-500" /></div>
}

export function ChartSkeleton({ title, hint, order, reducedMotion }: { title: string; hint: string; order: number; reducedMotion: boolean }) {
  return <Card style={{ '--stagger-index': order } as CSSProperties} className={`chart-card p-5 sm:p-6 ${reducedMotion ? '' : 'skeleton-card'}`}>
    <ChartHeading title={title} hint={hint} />
    <div className="skeleton-chart" aria-hidden="true"><span /><span /><span /><span /><span /></div>
  </Card>
}

export function EmptyChart({ loaded }: { loaded: boolean }) {
  return <div className="grid h-64 place-items-center text-sm text-slate-500">{loaded ? 'Sin datos disponibles.' : 'Cargando datos…'}</div>
}

export function formatChartDate(value: string) {
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short' }).format(date).replace('.', '')
}
