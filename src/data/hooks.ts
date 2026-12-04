import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext } from 'react'
import { CATALOG, fromCustom, unknownExercise, type Exercise } from './catalog'
import { db } from './db'
import type { BodyWeight, CustomExercise, Profile, SetEntry, Template, WorkoutSession } from './types'

// Lectures réactives : chaque écran se met à jour tout seul quand la base change.
// `undefined` = encore en chargement.

export function useProfile(): Profile | null | undefined {
  return useLiveQuery(async () => ((await db.meta.get('profile'))?.value as Profile | undefined) ?? null)
}

export function useTemplates(): Template[] | undefined {
  return useLiveQuery(async () => (await db.templates.filter((t) => !t.deletedAt).toArray()).sort((a, b) => a.name.localeCompare(b.name, 'fr')))
}

/** Toutes les séances non supprimées, la plus récente en premier (y compris celle en cours). */
export function useSessions(): WorkoutSession[] | undefined {
  return useLiveQuery(async () => (await db.sessions.filter((s) => !s.deletedAt).toArray()).sort((a, b) => b.startedAt - a.startedAt))
}

export function useActiveSession(): WorkoutSession | null | undefined {
  return useLiveQuery(async () => (await db.sessions.filter((s) => !s.deletedAt && s.endedAt === null).first()) ?? null)
}

export function useSets(): SetEntry[] | undefined {
  return useLiveQuery(() => db.sets.filter((s) => !s.deletedAt).toArray())
}

export function useBodyWeights(): BodyWeight[] | undefined {
  return useLiveQuery(async () => (await db.bodyweights.filter((b) => !b.deletedAt).toArray()).sort((a, b) => a.day.localeCompare(b.day)))
}

export function useCustomExercises(): CustomExercise[] | undefined {
  return useLiveQuery(() => db.exercises.filter((e) => !e.deletedAt).toArray())
}

export interface Exercises {
  /** Catalogue et exercices perso. */
  all: Exercise[]
  get: (id: string) => Exercise
}

export function buildExercises(custom: CustomExercise[]): Exercises {
  const all = [...CATALOG, ...custom.map(fromCustom)]
  const byId = new Map(all.map((e) => [e.id, e]))
  return { all, get: (id: string) => byId.get(id) ?? unknownExercise(id) }
}

/** Fourni par App une fois les exercices perso chargés : aucun écran ne voit un catalogue incomplet. */
export const ExercisesContext = createContext<Exercises | null>(null)

/** Catalogue complet, exercices perso compris, avec une recherche par id qui ne plante jamais. */
export function useExercises(): Exercises {
  const exercises = useContext(ExercisesContext)
  if (!exercises) throw new Error('Exercices absents : cet écran doit être sous ExercisesContext.')
  return exercises
}
