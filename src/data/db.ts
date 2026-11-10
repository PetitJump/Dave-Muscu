import Dexie, { type Table } from 'dexie'
import type { BodyWeight, CustomExercise, SetEntry, SyncTable, Template, WorkoutSession } from './types'

export interface MetaRow {
  key: string
  value: unknown
}

/** Ligne modifiée en local, à envoyer au serveur à la prochaine synchro. */
export interface PendingRow {
  table: SyncTable
  id: string
}

/** Base locale du téléphone (IndexedDB). Elle marche sans réseau. */
export class DaveDB extends Dexie {
  exercises!: Table<CustomExercise, string>
  templates!: Table<Template, string>
  sessions!: Table<WorkoutSession, string>
  sets!: Table<SetEntry, string>
  bodyweights!: Table<BodyWeight, string>
  meta!: Table<MetaRow, string>
  outbox!: Table<PendingRow, [SyncTable, string]>

  constructor(name = 'dave-muscu') {
    super(name)
    this.version(1).stores({
      exercises: 'id',
      templates: 'id',
      sessions: 'id, day, startedAt',
      sets: 'id, sessionId, exerciseId, day',
      bodyweights: 'id, day',
      meta: 'key',
      outbox: '[table+id]',
    })
  }
}

export const db = new DaveDB()
