// Contrat entre l'appli et le serveur (worker/). Seulement des types et des constantes.
import type { BodyWeight, Chain, CustomExercise, Equipment, Muscle, SetEntry, Template, WorkoutSession } from './types'

export interface PublicUser {
  id: string
  pseudo: string
  chain: Chain
}

export interface AuthResult {
  user: PublicUser
  token: string
  /** Code de connexion, renvoyé une seule fois, à la création du compte. */
  code?: string
}

export interface RegisterBody {
  pseudo: string
  chain: Chain
}

export interface LoginBody {
  pseudo: string
  code: string
}

export interface MePatch {
  pseudo?: string
  chain?: Chain
}

export interface SyncChanges {
  exercises: CustomExercise[]
  templates: Template[]
  sessions: WorkoutSession[]
  sets: SetEntry[]
  bodyweights: BodyWeight[]
}

export interface SyncBody {
  /** Dernier numéro de synchro déjà reçu par cet appareil. */
  cursor: number
  changes: SyncChanges
}

export interface SyncResult {
  cursor: number
  changes: SyncChanges
  /** Vrai s'il reste des lignes à recevoir : relancer une synchro. */
  more: boolean
  /** Lignes envoyées mais refusées (format invalide). */
  rejected: number
}

export interface GroupSummary {
  id: string
  name: string
  /** Code à partager pour rejoindre le groupe, au format XXXX-XXXX. */
  code: string
  members: number
}

export interface Member {
  id: string
  pseudo: string
  chain: Chain
}

export interface BoardRow {
  userId: string
  value: number
}

export interface Board {
  group: GroupSummary
  /** Mois AAAA-MM. */
  month: string
  members: Member[]
  /** Séances terminées dans le mois. */
  sessions: BoardRow[]
  /** Progression moyenne en %, sur les exercices déjà faits avant le mois. */
  progress: BoardRow[]
  /** Meilleure charge du mois, exercice par exercice. */
  loads: { exerciseId: string; rows: BoardRow[] }[]
}

export interface SharedExercise {
  id: string
  name: string
  muscle: Muscle
  equipment: Equipment
}

/** Ce qu'un membre du groupe voit d'un autre : records et séances, jamais le poids de corps. */
export interface FriendProfile {
  member: Member
  records: { exerciseId: string; weight: number; reps: number; day: string }[]
  templates: { id: string; name: string; exerciseIds: string[] }[]
  /** Exercices perso utilisés par ses séances, pour pouvoir les copier. */
  exercises: SharedExercise[]
}

export interface ApiError {
  error: string
}

/** Lignes envoyées au plus par synchro. */
export const MAX_PUSH_ROWS = 400

export const emptyChanges = (): SyncChanges => ({ exercises: [], templates: [], sessions: [], sets: [], bodyweights: [] })
