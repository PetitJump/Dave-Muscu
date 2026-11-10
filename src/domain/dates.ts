// Jours locaux au format AAAA-MM-JJ : une séance appartient au jour où elle commence,
// dans le fuseau du téléphone.

const pad = (n: number) => String(n).padStart(2, '0')

export const localDay = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day)
  d.setDate(d.getDate() + n)
  return localDay(d)
}

/** Nombre de jours de `from` à `to` (positif si `to` est après). Insensible aux changements d'heure. */
export const daysBetween = (from: string, to: string) => Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000)

export const monthKey = (day: string) => day.slice(0, 7)

/** Lundi de la semaine du jour donné. */
export function weekStart(day: string): string {
  const d = parseDay(day)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return localDay(d)
}

export const shortDay = (day: string) => parseDay(day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

export function longDay(day: string): string {
  const text = parseDay(day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return text[0].toUpperCase() + text.slice(1)
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
}

export function relativeDay(day: string, today: string = localDay()): string {
  const n = daysBetween(day, today)
  if (n <= 0) return "aujourd'hui"
  if (n === 1) return 'hier'
  if (n < 7) return `il y a ${n} jours`
  return `le ${shortDay(day)}`
}

export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}
