import { describe, expect, it } from 'vitest'
import { CATALOG, unknownExercise } from '../data/catalog'
import type { SetEntry, WorkoutSession } from '../data/types'
import {
  attendanceGrid,
  bestLoadSeries,
  compareWithLast,
  recordsBeaten,
  sessionsInMonth,
  totalVolume,
  weeklySessions,
} from './stats'

const lookup = (id: string) => CATALOG.find((e) => e.id === id) ?? unknownExercise(id)

const session = (id: string, day: string, ended = true): WorkoutSession => ({
  id,
  name: 'Push',
  templateId: null,
  exerciseIds: [],
  day,
  startedAt: Date.parse(`${day}T18:00:00`),
  endedAt: ended ? Date.parse(`${day}T19:00:00`) : null,
  updatedAt: 0,
  deletedAt: null,
})

let n = 0
const set = (sessionId: string, day: string, exerciseId: string, weight: number, reps = 10): SetEntry => {
  n++
  return {
    id: `set-${n}`,
    sessionId,
    exerciseId,
    position: 0,
    day,
    weight,
    reps,
    effort: null,
    note: '',
    doneAt: Date.parse(`${day}T18:00:00`) + n * 1000,
    updatedAt: 0,
    deletedAt: null,
  }
}

describe('scores', () => {
  const sessions = [session('s1', '2026-10-26'), session('s2', '2026-11-02'), session('s3', '2026-11-04'), session('s4', '2026-11-09', false)]
  const sets = [
    set('s1', '2026-10-26', 'chest-press', 50),
    set('s1', '2026-10-26', 'chest-press', 50),
    set('s2', '2026-11-02', 'chest-press', 55),
    set('s2', '2026-11-02', 'curl-halteres', 10),
    set('s3', '2026-11-04', 'chest-press', 55, 12),
    set('s3', '2026-11-04', 'pec-deck', 40),
  ]

  it('compte les séances terminées seulement', () => {
    expect(sessionsInMonth(sessions, '2026-11')).toBe(2)
    expect(weeklySessions(sessions, 3, '2026-11-09')).toEqual([1, 2, 0])
  })

  it('compte les haltères pour les deux mains dans le volume', () => {
    expect(totalVolume([set('x', '2026-11-02', 'curl-halteres', 10)], lookup)).toBe(200)
    expect(totalVolume([set('x', '2026-11-02', 'chest-press', 10)], lookup)).toBe(100)
  })

  it('trace la charge max par séance, dans l ordre', () => {
    expect(bestLoadSeries(sets, 'chest-press').map((p) => p.value)).toEqual([50, 55, 55])
  })

  it('signale un record seulement s il bat une charge déjà faite', () => {
    expect(recordsBeaten('s2', sets)).toEqual([{ exerciseId: 'chest-press', weight: 55, reps: 10, before: 50 }])
    expect(recordsBeaten('s3', sets)).toEqual([])
  })

  it('compare à la dernière fois : charge, répétitions, première fois', () => {
    expect(compareWithLast('s2', sets)).toEqual([
      { exerciseId: 'chest-press', kind: 'up', text: '+5 kg' },
      { exerciseId: 'curl-halteres', kind: 'new', text: 'Première fois' },
    ])
    expect(compareWithLast('s3', sets)[0]).toEqual({ exerciseId: 'chest-press', kind: 'up', text: '+2 rép.' })
  })

  it('remplit la grille d assiduité et marque les jours à venir', () => {
    // Semaines du 19 octobre, du 26 octobre et du 2 novembre.
    const grid = attendanceGrid(sets, sessions, lookup, 3, '2026-11-04')
    expect(grid).toHaveLength(3)
    expect(grid[0].every((level) => level === 0)).toBe(true)
    expect(grid[1][0]).toBe(2)
    expect(grid[2][0]).toBe(1)
    expect(grid[2][1]).toBe(0)
    expect(grid[2][2]).toBe(3)
    expect(grid[2][3]).toBe(-1)
  })
})

describe('records d une ancienne séance', () => {
  it('ne compte que les séries faites avant la séance', () => {
    const sets = [
      set('a1', '2026-10-01', 'leg-extension', 40),
      set('a2', '2026-10-08', 'leg-extension', 45),
      set('a3', '2026-10-15', 'leg-extension', 50),
    ]
    expect(recordsBeaten('a2', sets)).toEqual([{ exerciseId: 'leg-extension', weight: 45, reps: 10, before: 40 }])
  })
})
