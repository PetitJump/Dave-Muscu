// Modèle de données de Dave Muscu. Les lignes synchronisées plus tard avec le serveur
// portent un id, une date de modification et une date de suppression (suppression douce).

export type Chain = 'basic-fit' | 'fitness-park'
export type Effort = 'facile' | 'moyen' | 'dur'

export const CHAIN_LABEL: Record<Chain, string> = {
  'basic-fit': 'Basic-Fit',
  'fitness-park': 'Fitness Park',
}

export const MUSCLES = [
  'Pectoraux',
  'Dos',
  'Épaules',
  'Biceps',
  'Triceps',
  'Quadriceps',
  'Ischios',
  'Fessiers',
  'Mollets',
  'Abdos',
  'Lombaires',
] as const
export type Muscle = (typeof MUSCLES)[number]

export const EQUIPMENTS = ['Machine', 'Disques', 'Poulie', 'Smith', 'Barre', 'Haltères', 'Poids du corps'] as const
export type Equipment = (typeof EQUIPMENTS)[number]

export interface Entity {
  id: string
  updatedAt: number
  /** Non nul : ligne supprimée, gardée pour que la suppression se propage. */
  deletedAt: number | null
}

/** Exercice créé par l'utilisateur, en plus du catalogue. */
export interface CustomExercise extends Entity {
  name: string
  muscle: Muscle
  equipment: Equipment
}

/** Modèle de séance nommé (Push, Pull...). */
export interface Template extends Entity {
  name: string
  exerciseIds: string[]
}

export interface WorkoutSession extends Entity {
  name: string
  templateId: string | null
  /** Exercices prévus ou ajoutés, dans l'ordre de la séance. */
  exerciseIds: string[]
  /** Jour local AAAA-MM-JJ du début de séance. */
  day: string
  startedAt: number
  /** Nul tant que la séance est en cours. */
  endedAt: number | null
}

export interface SetEntry extends Entity {
  sessionId: string
  exerciseId: string
  /** Rang de la série dans l'exercice, à partir de 0. */
  position: number
  day: string
  /** Haltères : par main. Barre : total. Machine : valeur affichée. Poids du corps : lest. */
  weight: number
  reps: number
  effort: Effort | null
  note: string
  doneAt: number
}

export interface BodyWeight extends Entity {
  day: string
  kg: number
}

export interface Profile {
  pseudo: string
  chain: Chain
  createdAt: number
  /** Exercices du catalogue masqués : absents de la salle de l'utilisateur. */
  hidden: string[]
}

export type SyncTable = 'exercises' | 'templates' | 'sessions' | 'sets' | 'bodyweights'

export const SYNC_TABLES: SyncTable[] = ['exercises', 'templates', 'sessions', 'sets', 'bodyweights']
