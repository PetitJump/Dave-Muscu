import type { Effort, SetEntry } from '../data/types'

export type SetLike = Pick<SetEntry, 'weight' | 'reps' | 'effort'>

export interface Advice {
  weight: number
  reps: number
  text: string
}

const round = (n: number) => Math.round(n * 100) / 100

function effortWord(efforts: (Effort | null)[]): string {
  if (efforts.length > 0 && efforts.every((e) => e === 'facile')) return ', effort facile'
  if (efforts.some((e) => e === 'moyen')) return ', effort moyen'
  return ''
}

/**
 * Double progression, à partir des séries de la dernière fois.
 * Toutes les séries à la charge max tenues et aucune notée dure : on monte la charge.
 * Sinon : même charge, une répétition de plus que la première série.
 */
export function advise(last: SetLike[], step: number): Advice | null {
  if (last.length === 0) return null
  const top = Math.max(...last.map((s) => s.weight))
  const atTop = last.filter((s) => s.weight === top)
  const firstReps = atTop[0].reps
  if (top <= 0) return { weight: 0, reps: firstReps + 1, text: 'Sans charge : vise une répétition de plus' }
  const kept = atTop.every((s) => s.reps >= firstReps)
  const hard = atTop.some((s) => s.effort === 'dur')
  if (kept && !hard) {
    return { weight: round(top + step), reps: firstReps, text: `Toutes tes séries tenues${effortWord(atTop.map((s) => s.effort))}` }
  }
  return {
    weight: top,
    reps: firstReps + 1,
    text: hard ? 'Série dure la dernière fois : même charge' : 'Répétitions en baisse : même charge',
  }
}

/** Séries de la dernière séance où l'exercice a été fait, hors séance en cours. */
export function lastPerformance(sets: SetEntry[], exerciseId: string, excludeSessionId?: string): SetEntry[] {
  const mine = sets.filter((s) => s.exerciseId === exerciseId && !s.deletedAt && s.sessionId !== excludeSessionId)
  if (mine.length === 0) return []
  const latest = mine.reduce((a, b) => (b.doneAt > a.doneAt ? b : a))
  return mine.filter((s) => s.sessionId === latest.sessionId).sort((a, b) => a.position - b.position)
}

/** Meilleure charge connue pour un exercice, hors séance donnée. -Infinity si jamais fait. */
export function bestWeight(sets: SetEntry[], exerciseId: string, excludeSessionId?: string): number {
  let best = -Infinity
  for (const s of sets) {
    if (s.exerciseId === exerciseId && !s.deletedAt && s.sessionId !== excludeSessionId && s.weight > best) best = s.weight
  }
  return best
}
