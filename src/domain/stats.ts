import { volumeFactor, type Exercise } from '../data/catalog'
import type { SetEntry, WorkoutSession } from '../data/types'
import { addDays, localDay, monthKey, shortDay, weekStart } from './dates'

export interface Point {
  label: string
  value: number
}

export type ExerciseLookup = (id: string) => Exercise

const live = <T extends { deletedAt: number | null }>(rows: T[]) => rows.filter((r) => !r.deletedAt)

export const finished = (sessions: WorkoutSession[]) => live(sessions).filter((s) => s.endedAt !== null)

/** Volume d'une série en kilos, haltères comptés pour les deux mains. */
export const setVolume = (s: SetEntry, lookup: ExerciseLookup) => s.weight * s.reps * volumeFactor(lookup(s.exerciseId).equipment)

export const totalVolume = (sets: SetEntry[], lookup: ExerciseLookup) => live(sets).reduce((sum, s) => sum + setVolume(s, lookup), 0)

export const sessionsInMonth = (sessions: WorkoutSession[], month: string) => finished(sessions).filter((s) => monthKey(s.day) === month).length

/** Lundis des `weeks` dernières semaines, de la plus ancienne à la courante. */
export function lastWeeks(weeks: number, today: string = localDay()): string[] {
  const current = weekStart(today)
  return Array.from({ length: weeks }, (_, i) => addDays(current, -7 * (weeks - 1 - i)))
}

export function weeklySessions(sessions: WorkoutSession[], weeks: number, today: string = localDay()): number[] {
  const starts = lastWeeks(weeks, today)
  const counts = new Map(starts.map((w) => [w, 0]))
  for (const s of finished(sessions)) {
    const w = weekStart(s.day)
    if (counts.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1)
  }
  return starts.map((w) => counts.get(w) ?? 0)
}

/** Volume par semaine, en tonnes. */
export function weeklyVolume(sets: SetEntry[], lookup: ExerciseLookup, weeks: number, today: string = localDay()): Point[] {
  const starts = lastWeeks(weeks, today)
  const totals = new Map(starts.map((w) => [w, 0]))
  for (const s of live(sets)) {
    const w = weekStart(s.day)
    if (totals.has(w)) totals.set(w, (totals.get(w) ?? 0) + setVolume(s, lookup))
  }
  return starts.map((w) => ({ label: shortDay(w), value: Math.round((totals.get(w) ?? 0) / 100) / 10 }))
}

/** Volume par muscle depuis un jour donné, en tonnes, du plus fort au plus faible. */
export function volumeByMuscle(sets: SetEntry[], lookup: ExerciseLookup, fromDay: string): Point[] {
  const totals = new Map<string, number>()
  for (const s of live(sets)) {
    if (s.day < fromDay) continue
    const muscle = lookup(s.exerciseId).muscle
    totals.set(muscle, (totals.get(muscle) ?? 0) + setVolume(s, lookup))
  }
  return [...totals.entries()]
    .map(([label, kg]) => ({ label, value: Math.round(kg / 100) / 10 }))
    .filter((p) => p.value > 0)
    .sort((a, b) => b.value - a.value)
}

/** Charge max par séance pour un exercice, dans l'ordre chronologique. */
export function bestLoadSeries(sets: SetEntry[], exerciseId: string): Point[] {
  const bySession = new Map<string, { day: string; doneAt: number; best: number }>()
  for (const s of live(sets)) {
    if (s.exerciseId !== exerciseId) continue
    const cur = bySession.get(s.sessionId)
    if (!cur) bySession.set(s.sessionId, { day: s.day, doneAt: s.doneAt, best: s.weight })
    else cur.best = Math.max(cur.best, s.weight)
  }
  return [...bySession.values()].sort((a, b) => a.doneAt - b.doneAt).map((p) => ({ label: shortDay(p.day), value: p.best }))
}

/** Exercices du plus fait au moins fait (en nombre de séances). */
export function exercisesByFrequency(sets: SetEntry[]): string[] {
  const sessionsOf = new Map<string, Set<string>>()
  for (const s of live(sets)) {
    const set = sessionsOf.get(s.exerciseId) ?? new Set<string>()
    set.add(s.sessionId)
    sessionsOf.set(s.exerciseId, set)
  }
  return [...sessionsOf.entries()].sort((a, b) => b[1].size - a[1].size).map(([id]) => id)
}

/**
 * Grille d'assiduité : `weeks` colonnes de 7 jours (lundi en premier).
 * 0 = pas de séance, 1 à 3 = volume du jour par tiers, -1 = jour à venir.
 */
export function attendanceGrid(sets: SetEntry[], sessions: WorkoutSession[], lookup: ExerciseLookup, weeks: number, today: string = localDay()): number[][] {
  const daysWithSession = new Set(finished(sessions).map((s) => s.day))
  const volumeByDay = new Map<string, number>()
  for (const s of live(sets)) volumeByDay.set(s.day, (volumeByDay.get(s.day) ?? 0) + setVolume(s, lookup))
  const volumes = [...daysWithSession].map((d) => volumeByDay.get(d) ?? 0).sort((a, b) => a - b)
  const low = volumes[Math.floor(volumes.length / 3)] ?? 0
  const high = volumes[Math.floor((volumes.length * 2) / 3)] ?? 0
  return lastWeeks(weeks, today).map((monday) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(monday, d)
      if (day > today) return -1
      if (!daysWithSession.has(day)) return 0
      const v = volumeByDay.get(day) ?? 0
      return v < low ? 1 : v < high ? 2 : 3
    }),
  )
}

export interface SessionTotals {
  sets: number
  volume: number
  durationMs: number
}

export function sessionTotals(session: WorkoutSession, sets: SetEntry[], lookup: ExerciseLookup): SessionTotals {
  const mine = live(sets).filter((s) => s.sessionId === session.id)
  return {
    sets: mine.length,
    volume: totalVolume(mine, lookup),
    durationMs: (session.endedAt ?? Date.now()) - session.startedAt,
  }
}

export interface RecordBeaten {
  exerciseId: string
  weight: number
  reps: number
  before: number
}

/** Exercices de la séance dont la charge dépasse le meilleur d'avant. La première fois ne compte pas. */
export function recordsBeaten(sessionId: string, sets: SetEntry[]): RecordBeaten[] {
  const all = live(sets)
  const mine = all.filter((s) => s.sessionId === sessionId)
  const out: RecordBeaten[] = []
  const start = Math.min(...mine.map((s) => s.doneAt))
  for (const exerciseId of new Set(mine.map((s) => s.exerciseId))) {
    const before = all.filter((s) => s.exerciseId === exerciseId && s.sessionId !== sessionId && s.doneAt < start)
    if (before.length === 0) continue
    const previousBest = Math.max(...before.map((s) => s.weight))
    const top = mine.filter((s) => s.exerciseId === exerciseId).reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a))
    if (top.weight > previousBest) out.push({ exerciseId, weight: top.weight, reps: top.reps, before: previousBest })
  }
  return out
}

export type CompareKind = 'up' | 'same' | 'down' | 'new'

export interface Comparison {
  exerciseId: string
  kind: CompareKind
  text: string
}

const fr = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

/** Meilleure série de la séance contre celle de la dernière fois, exercice par exercice. */
export function compareWithLast(sessionId: string, sets: SetEntry[]): Comparison[] {
  const all = live(sets)
  const mine = all.filter((s) => s.sessionId === sessionId)
  const order: string[] = []
  for (const s of [...mine].sort((a, b) => a.doneAt - b.doneAt)) if (!order.includes(s.exerciseId)) order.push(s.exerciseId)
  const best = (rows: SetEntry[]) => rows.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a))
  return order.map((exerciseId) => {
    const now = best(mine.filter((s) => s.exerciseId === exerciseId))
    const firstDone = Math.min(...mine.filter((s) => s.exerciseId === exerciseId).map((s) => s.doneAt))
    const earlier = all.filter((s) => s.exerciseId === exerciseId && s.sessionId !== sessionId && s.doneAt < firstDone)
    if (earlier.length === 0) return { exerciseId, kind: 'new' as const, text: 'Première fois' }
    const lastSessionId = earlier.reduce((a, b) => (b.doneAt > a.doneAt ? b : a)).sessionId
    const then = best(earlier.filter((s) => s.sessionId === lastSessionId))
    if (now.weight !== then.weight) {
      const diff = now.weight - then.weight
      return { exerciseId, kind: diff > 0 ? ('up' as const) : ('down' as const), text: `${diff > 0 ? '+' : '−'}${fr(Math.abs(diff))} kg` }
    }
    if (now.reps !== then.reps) {
      const diff = now.reps - then.reps
      const word = Math.abs(diff) > 1 ? 'rép.' : 'rép.'
      return { exerciseId, kind: diff > 0 ? ('up' as const) : ('down' as const), text: `${diff > 0 ? '+' : '−'}${Math.abs(diff)} ${word}` }
    }
    return { exerciseId, kind: 'same' as const, text: 'Pareil' }
  })
}
