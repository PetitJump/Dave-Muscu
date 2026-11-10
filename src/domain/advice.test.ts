import { describe, expect, it } from 'vitest'
import type { Effort, SetEntry } from '../data/types'
import { advise, bestWeight, lastPerformance } from './advice'

const s = (weight: number, reps: number, effort: Effort | null = null) => ({ weight, reps, effort })

describe('conseil de charge', () => {
  it('monte la charge quand toutes les séries sont tenues sans effort dur', () => {
    expect(advise([s(60, 10, 'moyen'), s(60, 10, 'moyen'), s(60, 10, 'moyen')], 2.5)).toEqual({
      weight: 62.5,
      reps: 10,
      text: 'Toutes tes séries tenues, effort moyen',
    })
  })

  it('garde la charge si une série était dure', () => {
    expect(advise([s(60, 10, 'moyen'), s(60, 10, 'dur')], 2.5)).toMatchObject({ weight: 60, reps: 11 })
  })

  it('garde la charge si les répétitions baissent', () => {
    expect(advise([s(24, 10, 'moyen'), s(24, 9, 'moyen')], 2)).toMatchObject({ weight: 24, reps: 11 })
  })

  it('ne regarde que les séries à la charge maximale', () => {
    expect(advise([s(40, 12, 'facile'), s(50, 8, 'facile'), s(50, 8, 'facile')], 5)).toEqual({
      weight: 55,
      reps: 8,
      text: 'Toutes tes séries tenues, effort facile',
    })
  })

  it('sans effort noté, monte quand même la charge', () => {
    expect(advise([s(30, 10), s(30, 10)], 5)).toEqual({ weight: 35, reps: 10, text: 'Toutes tes séries tenues' })
  })

  it('sans charge, propose une répétition de plus', () => {
    expect(advise([s(0, 12)], 2.5)).toMatchObject({ weight: 0, reps: 13 })
  })

  it('ne propose rien la première fois', () => {
    expect(advise([], 5)).toBeNull()
  })

  it('arrondit la charge proposée', () => {
    expect(advise([s(22.5, 10, 'facile')], 2.5)?.weight).toBe(25)
  })
})

const set = (id: string, sessionId: string, exerciseId: string, position: number, weight: number, doneAt: number): SetEntry => ({
  id,
  sessionId,
  exerciseId,
  position,
  day: '2026-11-01',
  weight,
  reps: 10,
  effort: null,
  note: '',
  doneAt,
  updatedAt: doneAt,
  deletedAt: null,
})

describe('dernière fois et meilleure charge', () => {
  const sets = [
    set('a', 's1', 'chest-press', 0, 50, 100),
    set('b', 's1', 'chest-press', 1, 50, 200),
    set('c', 's2', 'chest-press', 1, 55, 1200),
    set('d', 's2', 'chest-press', 0, 55, 1100),
    set('e', 's3', 'chest-press', 0, 60, 2000),
    { ...set('f', 's2', 'chest-press', 2, 90, 1300), deletedAt: 1400 },
  ]

  it('rend les séries de la dernière séance, dans l ordre, hors séance en cours', () => {
    expect(lastPerformance(sets, 'chest-press', 's3').map((x) => x.id)).toEqual(['d', 'c'])
  })

  it('ignore les séries supprimées pour la meilleure charge', () => {
    expect(bestWeight(sets, 'chest-press', 's3')).toBe(55)
    expect(bestWeight(sets, 'pec-deck')).toBe(-Infinity)
  })
})
