import { addDays, localDay, parseDay, weekStart } from '../domain/dates'
import { CATALOG, stepFor } from './catalog'
import { db } from './db'
import { newId } from './repo'
import type { BodyWeight, Effort, SetEntry, Template, WorkoutSession } from './types'

// Données d'exemple pour tester l'appli : 12 semaines de séances.
// Elles ne passent pas par la file d'envoi : elles ne partiront jamais sur le serveur.

const PLANS: { name: string; exercises: [string, number][] }[] = [
  {
    name: 'Push',
    exercises: [
      ['chest-press', 50],
      ['pec-deck', 35],
      ['developpe-incline-halteres', 18],
      ['presse-epaules', 30],
      ['elevations-laterales', 20],
      ['pushdown', 22.5],
    ],
  },
  {
    name: 'Pull',
    exercises: [
      ['tirage-vertical', 45],
      ['tirage-horizontal', 40],
      ['rowing-machine', 40],
      ['curl-machine', 20],
      ['curl-halteres', 10],
    ],
  },
  {
    name: 'Jambes',
    exercises: [
      ['presse-cuisses', 120],
      ['leg-extension', 40],
      ['leg-curl-assis', 35],
      ['mollets-debout', 60],
      ['abducteurs', 45],
    ],
  },
]

const EFFORTS: Effort[] = ['facile', 'moyen', 'moyen', 'dur']

/** Vrai dès qu'une donnée de l'utilisateur existe : l'exemple ne doit jamais s'y mêler. */
export async function hasData(): Promise<boolean> {
  for (const table of [db.sessions, db.templates, db.sets, db.bodyweights, db.exercises]) {
    if ((await table.count()) > 0) return true
  }
  return false
}

export async function loadDemo(): Promise<void> {
  if (await hasData()) throw new Error("Il y a déjà des données : l'exemple n'est chargé que sur une appli vide.")
  const today = localDay()
  const now = Date.now()
  const templates: Template[] = PLANS.map((p) => ({ id: newId(), name: p.name, exerciseIds: p.exercises.map(([id]) => id), updatedAt: now, deletedAt: null }))
  const sessions: WorkoutSession[] = []
  const sets: SetEntry[] = []
  const firstMonday = addDays(weekStart(today), -7 * 11)

  for (let week = 0; week < 12; week++) {
    // Lundi, mercredi, vendredi, avec quelques semaines plus légères.
    const days = week % 5 === 3 ? [0, 3] : [0, 2, 4]
    days.forEach((offset, i) => {
      const day = addDays(firstMonday, week * 7 + offset)
      if (day >= today) return
      const planIndex = (week * 3 + i) % PLANS.length
      const plan = PLANS[planIndex]
      const start = parseDay(day)
      start.setHours(18, 10 + ((week + i) % 4) * 5)
      const sessionId = newId()
      let clock = start.getTime() + 4 * 60_000
      plan.exercises.forEach(([exerciseId, base]) => {
        const equipment = CATALOG.find((e) => e.id === exerciseId)?.equipment ?? 'Machine'
        const weight = base + stepFor(equipment) * Math.floor(week / 2)
        for (let position = 0; position < 3; position++) {
          const reps = 10 - (position === 2 && (week + planIndex) % 3 === 0 ? 1 : 0)
          sets.push({
            id: newId(),
            sessionId,
            exerciseId,
            position,
            day,
            weight,
            reps,
            effort: EFFORTS[(week + position + planIndex) % EFFORTS.length],
            note: '',
            doneAt: clock,
            updatedAt: now,
            deletedAt: null,
          })
          clock += 150_000
        }
      })
      sessions.push({
        id: sessionId,
        name: plan.name,
        templateId: templates[planIndex].id,
        exerciseIds: plan.exercises.map(([id]) => id),
        day,
        startedAt: start.getTime(),
        endedAt: clock + 120_000,
        updatedAt: now,
        deletedAt: null,
      })
    })
  }

  const weights: BodyWeight[] = Array.from({ length: 12 }, (_, week) => {
    const day = addDays(firstMonday, week * 7)
    return { id: `poids-${day}`, day, kg: Math.round((72.4 + week * 0.16) * 10) / 10, updatedAt: now, deletedAt: null }
  })

  await db.transaction('rw', [db.templates, db.sessions, db.sets, db.bodyweights, db.meta], async () => {
    await db.templates.bulkPut(templates)
    await db.sessions.bulkPut(sessions)
    await db.sets.bulkPut(sets)
    await db.bodyweights.bulkPut(weights)
    await db.meta.put({ key: 'demo', value: true })
  })
}
