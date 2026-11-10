import { Dumbbell, Minus, Plus, X } from 'lucide-react'
import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { photoFor, type Exercise } from './data/catalog'
import { ProfileContext } from './data/profile'
import type { Chain } from './data/types'
import type { Point } from './domain/stats'

export const fr = (n: number, digits = 1) =>
  n.toLocaleString('fr-FR', { maximumFractionDigits: digits })

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T | null
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  const index = options.findIndex((o) => o.value === value)
  const style = { '--n': options.length, '--i': Math.max(index, 0) } as CSSProperties
  return (
    <div className="seg" role="group" aria-label={label} style={style}>
      {index >= 0 && <span className="seg-thumb" aria-hidden />}
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chips<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Stepper({
  label,
  value,
  step,
  onChange,
}: {
  label: string
  value: number
  step: number
  onChange: (n: number) => void
}) {
  const timer = useRef<number | undefined>(undefined)
  const pressing = useRef(false)
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])

  const bump = (dir: 1 | -1) => {
    const next = Math.max(0, Math.round((latest.current + dir * step) * 100) / 100)
    latest.current = next
    onChange(next)
  }
  const stop = () => {
    pressing.current = false
    window.clearTimeout(timer.current)
    window.clearInterval(timer.current)
  }
  // Un seul appui à la fois : un second doigt ne lance pas un minuteur que plus rien n'arrêterait.
  const hold = (dir: 1 | -1) => {
    if (pressing.current) return
    stop()
    pressing.current = true
    bump(dir)
    timer.current = window.setTimeout(() => {
      timer.current = window.setInterval(() => bump(dir), 85)
    }, 380)
  }
  useEffect(() => stop, [])

  const button = (dir: 1 | -1) => (
    <button
      type="button"
      aria-label={`${dir > 0 ? 'Augmenter' : 'Diminuer'} ${label}`}
      onPointerDown={() => hold(dir)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          bump(dir)
        }
      }}
    >
      {dir > 0 ? <Plus size={20} /> : <Minus size={20} />}
    </button>
  )

  return (
    <div className="stepper-wrap">
      <span className="stepper-label">{label}</span>
      <div className="stepper">
        {button(-1)}
        <output aria-live="polite">{fr(value, 2)}</output>
        {button(1)}
      </div>
    </div>
  )
}

/** Photo d'un exercice, celle de la marque de la salle de l'utilisateur quand elle existe. */
export function MachinePhoto({ machine, chain, className = '' }: { machine: Exercise; chain?: Chain; className?: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const profile = useContext(ProfileContext)
  const photo = photoFor(machine, chain ?? profile?.chain ?? 'basic-fit')
  const src = photo?.src
  const failed = src !== undefined && failedSrc === src
  return (
    <div className={`photo ${photo?.studio && !failed ? 'studio ' : ''}${className}`}>
      {src && !failed ? (
        <img src={src} alt={machine.name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} />
      ) : (
        <div className="photo-empty" aria-hidden>
          <Dumbbell size={30} strokeWidth={1.4} />
        </div>
      )}
    </div>
  )
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Tile({ label, value, unit, delta }: { label: string; value: string; unit?: string; delta?: string }) {
  return (
    <div className="glass tile">
      <p className="tile-label">{label}</p>
      <p className="tile-value">
        {value}
        {unit && <span className="tile-unit"> {unit}</span>}
      </p>
      {delta && <p className="delta">{delta}</p>}
    </div>
  )
}

export function Sheet({
  title,
  subtitle,
  icon,
  onClose,
  tall = false,
  children,
}: {
  title: string
  subtitle?: string
  icon?: ReactNode
  onClose: () => void
  tall?: boolean
  children: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  const pressedBackdrop = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Le focus entre dans la fenêtre, le reste de l'appli devient inerte, puis le focus revient.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    panel.current?.focus()
    return () => {
      root?.removeAttribute('inert')
      previous?.focus()
    }
  }, [])

  return createPortal(
    <div
      className="sheet-wrap"
      onPointerDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        // Une sélection de texte relâchée sur le fond ne ferme pas la fenêtre.
        if (e.target === e.currentTarget && pressedBackdrop.current) onClose()
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={tall ? 'glass float sheet sheet-tall' : 'glass float sheet'}
      >
        <div className={icon ? 'sheet-head' : 'sheet-head no-icon'}>
          {icon}
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Fermer" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/* Graphiques */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

function niceScale(low: number, high: number, zero = false) {
  let bottom = zero ? 0 : low
  let top = high
  // Valeurs toutes égales : on ouvre l'échelle pour éviter une division par zéro.
  if (top - bottom < 1e-9) {
    top += 1
    if (!zero) bottom = Math.max(0, bottom - 1)
  }
  const range = top - bottom
  const raw = range / 3
  const power = 10 ** Math.floor(Math.log10(raw))
  const ratio = raw / power
  const step = (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 2.5 ? 2.5 : ratio <= 5 ? 5 : 10) * power
  const min = zero ? 0 : Math.floor(bottom / step) * step
  const max = Math.ceil(top / step) * step
  const ticks: number[] = []
  for (let t = min; t <= max + step / 2; t += step) ticks.push(Math.round(t * 100) / 100)
  const digits = step >= 1 ? 0 : step >= 0.1 ? 1 : 2
  return { min, max, ticks, digits }
}

function monotonePath(points: [number, number][]) {
  const n = points.length
  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1][0] - points[i][0]
    slope[i] = (points[i + 1][1] - points[i][1]) / dx[i]
  }
  const tangent: number[] = [slope[0]]
  for (let i = 1; i < n - 1; i++) {
    tangent[i] = slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])
  }
  tangent[n - 1] = slope[n - 2]
  let d = `M${points[0][0]},${points[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += `C${points[i][0] + h},${points[i][1] + h * tangent[i]} ${points[i + 1][0] - h},${points[i + 1][1] - h * tangent[i + 1]} ${points[i + 1][0]},${points[i + 1][1]}`
  }
  return d
}

function DataTable({ caption, data, unit }: { caption: string; data: Point[]; unit: string }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <tbody>
        {data.map((d) => (
          <tr key={d.label}>
            <th scope="row">{d.label}</th>
            <td>
              {fr(d.value)} {unit}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Tooltip({ x, y, title, value }: { x: number; y: number; title: string; value: string }) {
  return (
    <div className="tip" style={{ left: x, top: y }}>
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  )
}

export function LineChart({ data, unit, caption, height = 190 }: { data: Point[]; unit: string; caption: string; height?: number }) {
  const [ref, measured] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  if (data.length === 0) return null
  const width = Math.max(measured, 220)
  const pad = { top: 26, right: 16, bottom: 24, left: 36 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const values = data.map((d) => d.value)
  const { min, max, ticks, digits } = niceScale(Math.min(...values), Math.max(...values))
  const x = (i: number) => (data.length === 1 ? pad.left + innerW / 2 : pad.left + (i / (data.length - 1)) * innerW)
  const y = (v: number) => pad.top + (1 - (v - min) / (max - min)) * innerH
  const points = data.map((d, i): [number, number] => [x(i), y(d.value)])
  const line = monotonePath(points)
  const base = pad.top + innerH
  const area = `${line}L${x(data.length - 1)},${base}L${x(0)},${base}Z`
  const last = data[data.length - 1]
  const gradientId = `aire-${caption.replace(/\W/g, '')}`
  const shown = hover ?? data.length - 1

  return (
    <div
      ref={ref}
      className="chart"
      style={{ height }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const ratio = (e.clientX - rect.left - pad.left) / innerW
        setHover(Math.min(data.length - 1, Math.max(0, Math.round(ratio * Math.max(1, data.length - 1)))))
      }}
      onPointerLeave={() => setHover(null)}
    >
      <svg width={width} height={height} aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.16" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
            <text className="axis" x={pad.left - 8} y={y(t) + 4} textAnchor="end">
              {fr(t, digits)}
            </text>
          </g>
        ))}
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} className="line" />
        {[...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])].map((i, position) => (
          <text key={i} className="axis" x={x(i)} y={height - 6} textAnchor={position === 0 ? 'start' : position === 1 ? 'middle' : 'end'}>
            {data[i].label}
          </text>
        ))}
        {hover !== null && <line className="cross" x1={x(hover)} x2={x(hover)} y1={pad.top} y2={base} />}
        <circle className="dot" cx={x(shown)} cy={y(data[shown].value)} r={4.5} />
        {hover === null && (
          <text className="end-label" x={x(data.length - 1)} y={y(last.value) - 12} textAnchor="end">
            {fr(last.value)} {unit}
          </text>
        )}
      </svg>
      {hover !== null && <Tooltip x={x(hover)} y={y(data[hover].value)} title={data[hover].label} value={`${fr(data[hover].value)} ${unit}`} />}
      <DataTable caption={caption} data={data} unit={unit} />
    </div>
  )
}

export function BarChart({ data, unit, caption, height = 180 }: { data: Point[]; unit: string; caption: string; height?: number }) {
  const [ref, measured] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  if (data.length === 0) return null
  const width = Math.max(measured, 220)
  const pad = { top: 24, right: 8, bottom: 24, left: 30 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const { max, ticks, digits } = niceScale(0, Math.max(...data.map((d) => d.value)), true)
  const band = innerW / data.length
  const bar = Math.min(24, band - 4)
  const y = (v: number) => pad.top + (1 - v / max) * innerH
  const base = pad.top + innerH
  const centre = (i: number) => pad.left + band * (i + 0.5)
  const shape = (i: number, v: number) => {
    const left = centre(i) - bar / 2
    const top = y(v)
    const r = Math.min(4, bar / 2, base - top)
    return `M${left},${base}V${top + r}Q${left},${top} ${left + r},${top}H${left + bar - r}Q${left + bar},${top} ${left + bar},${top + r}V${base}Z`
  }
  const lastIndex = data.length - 1
  const last = data[lastIndex]

  return (
    <div ref={ref} className="chart" style={{ height }} onPointerLeave={() => setHover(null)}>
      <svg width={width} height={height} aria-hidden>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
            <text className="axis" x={pad.left - 8} y={y(t) + 4} textAnchor="end">
              {fr(t, digits)}
            </text>
          </g>
        ))}
        {data.map((d, i) => (
          <g key={d.label} onPointerEnter={() => setHover(i)}>
            <rect x={pad.left + band * i} y={pad.top} width={band} height={innerH} fill="transparent" />
            <path d={shape(i, d.value)} className={i === lastIndex || i === hover ? 'bar bar-on' : 'bar'} />
          </g>
        ))}
        <text className="axis" x={centre(0)} y={height - 6} textAnchor="start">
          {data[0].label}
        </text>
        <text className="axis" x={width - pad.right} y={height - 6} textAnchor="end">
          {last.label}
        </text>
        {hover === null && (
          <text className="end-label" x={centre(lastIndex)} y={y(last.value) - 8} textAnchor="middle">
            {fr(last.value)}
          </text>
        )}
      </svg>
      {hover !== null && <Tooltip x={centre(hover)} y={y(data[hover].value)} title={data[hover].label} value={`${fr(data[hover].value)} ${unit}`} />}
      <DataTable caption={caption} data={data} unit={unit} />
    </div>
  )
}

export function MiniBars({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values)
  return (
    <div className="mini-bars" role="img" aria-label={label}>
      {values.map((v, i) => (
        <span key={i} className={i === values.length - 1 ? 'on' : ''} style={{ height: `${Math.max(12, (v / max) * 100)}%` }} />
      ))}
    </div>
  )
}

export function RankedBars({ data, unit }: { data: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(1e-9, ...data.map((d) => d.value))
  return (
    <ul className="ranked">
      {data.map((d) => (
        <li key={d.label}>
          <span className="ranked-label">{d.label}</span>
          <span className="ranked-track">
            <span style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
          <span className="ranked-value">
            {fr(d.value)} {unit}
          </span>
        </li>
      ))}
    </ul>
  )
}

const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const LEVELS = ['Aucune séance', 'Petite séance', 'Séance moyenne', 'Grosse séance']

export function Heatmap({ weeks }: { weeks: number[][] }) {
  return (
    <div>
      <div className="heat" role="img" aria-label="Séances des 26 dernières semaines">
        {weeks.flatMap((week, w) =>
          week.map((level, d) => (
            <span key={`${w}-${d}`} className={level < 0 ? 'heat-future' : `heat-${level}`} title={level < 0 ? undefined : `${DAYS[d]}, semaine ${w + 1} : ${LEVELS[level]}`} />
          )),
        )}
      </div>
      <div className="heat-legend">
        <span>Il y a 6 mois</span>
        <span className="heat-scale" aria-hidden>
          <span className="heat-0" />
          <span className="heat-1" />
          <span className="heat-2" />
          <span className="heat-3" />
        </span>
        <span>Aujourd'hui</span>
      </div>
    </div>
  )
}
