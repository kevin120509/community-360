// Gráfica de línea del Resumen: interacciones por día. Usa los datos que el
// Resumen ya trae (/dashboard/interacciones-por-fecha), sin pedir nada nuevo.
// Importa recharts, por eso se carga en diferido (React.lazy) y no entra en el
// bundle del login.
import { type CSSProperties } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, ChartHeading, EmptyChart, formatChartDate } from '../shared'

export default function ResumenTrend({ dates, reducedMotion }: { dates: { fecha: string; total: number }[]; reducedMotion: boolean }) {
  return <Card style={{ '--stagger-index': 3 } as CSSProperties} className="chart-card reveal-card mt-4 p-5 sm:p-6">
    <ChartHeading title="Interacciones por día" hint="Actividad diaria en el historial registrado" />
    {dates.length ? <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={dates} margin={{ top: 8, right: 2, left: -22, bottom: 0 }}>
          <defs><linearGradient id="resumenTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6DDBA5" stopOpacity={0.3} /><stop offset="95%" stopColor="#6DDBA5" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="#243029" vertical={false} />
          <XAxis dataKey="fecha" tickFormatter={formatChartDate} interval="preserveStartEnd" tick={{ fill: '#9EADA4', fontSize: 9 }} axisLine={false} tickLine={false} tickMargin={8} minTickGap={8} />
          <YAxis allowDecimals={false} tick={{ fill: '#75867D', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ stroke: '#6DDBA5', strokeWidth: 1 }} labelFormatter={formatChartDate} contentStyle={{ background: '#19251E', border: '1px solid #3E6650', borderRadius: 8, color: '#ffffff' }} labelStyle={{ color: '#ffffff', fontWeight: 600 }} itemStyle={{ color: '#ffffff' }} />
          <Area type="monotone" dataKey="total" name="Interacciones" isAnimationActive={!reducedMotion} animationDuration={900} animationEasing="ease-out" stroke="#6DDBA5" strokeWidth={2.4} fill="url(#resumenTrendFill)" dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div> : <EmptyChart loaded />}
  </Card>
}
