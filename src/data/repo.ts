import type { Table } from 'dexie'
import { localDay } from '../domain/dates'
import { db } from './db'
import {
  SYNC_TABLES,
  type BodyWeight,
  type Chain,
  type CustomExercise,
  type Effort,
  type Entity,
  type Equipment,
  type Muscle,
  type Profile,
  type SetEntry,
  type SyncTable,
  type Template,
  type WorkoutSession,
} from './types'

// Toutes les écritures passent par ici : date de modification à jour, et ligne notée
// dans la file d'envoi pour la future synchronisation avec le serveur.

/** Identifiant unique. crypto.randomUUID n'existe qu'en HTTPS, d'où le repli. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

const table = (name: SyncTable) => db.table(name) as Table<Entity, string>

async function put<T extends Entity>(name: SyncTable, row: T): Promise<T> {
  const saved = { ...row, updatedAt: Date.now() }
  await db.transaction('rw', [table(name), db.outbox], async () => {
    await table(name).put(saved)
    await db.outbox.put({ table: name, id: saved.id })
  })
  return saved
}

async function softDelete(name: SyncTable, id: string): Promise<void> {
  const row = await table(name).get(id)
  if (row && !row.deletedAt) await put(name, { ...row, deletedAt: Date.now() })
}

/* Profil local */

export async function getProfile(): Promise<Profile | null> {
  const row = await db.meta.get('profile')
  return (row?.value as Profile | undefined) ?? null
}

export const saveProfile = (profile: Profile) => db.meta.put({ key: 'profile', value: profile })

export async function createProfile(pseudo: string, chain: Chain): Promise<Profile> {
  const profile: Profile = { pseudo: pseudo.trim(), chain, createdAt: Date.now(), hidden: [] }
  await saveProfile(profile)
  return profile
}

export async function updateProfile(patch: Partial<Pick<Profile, 'pseudo' | 'chain'>>): Promise<void> {
  const current = await getProfile()
  if (current) await saveProfile({ ...current, ...patch, pseudo: (patch.pseudo ?? current.pseudo).trim() })
}

/** Masque ou réaffiche un exercice du catalogue (machine absente de la salle). */
export async function setHidden(exerciseId: string, hidden: boolean): Promise<void> {
  const current = await getProfile()
  if (!current) return
  const rest = current.hidden.filter((id) => id !== exerciseId)
  await saveProfile({ ...current, hidden: hidden ? [...rest, exerciseId] : rest })
}

/* Exercices perso */

export async function createCustomExercise(name: string, muscle: Muscle, equipment: Equipment): Promise<CustomExercise> {
  return put('exercises', { id: `perso-${newId()}`, name: name.trim(), muscle, equipment, updatedAt: 0, deletedAt: null })
}

/* Modèles de séance */

export async function createTemplate(name: string, exerciseIds: string[]): Promise<Template> {
  return put('templates', { id: newId(), name: name.trim(), exerciseIds: [...exerciseIds], updatedAt: 0, deletedAt: null })
}

export async function updateTemplate(id: string, patch: Partial<Pick<Template, 'name' | 'exerciseIds'>>): Promise<void> {
  const current = await db.templates.get(id)
  if (current && !current.deletedAt) await put('templates', { ...current, ...patch, name: (patch.name ?? current.name).trim() })
}

export const deleteTemplate = (id: string) => softDelete('templates', id)

/* Séances */

export async function getActiveSession(): Promise<WorkoutSession | undefined> {
  return db.sessions.filter((s) => !s.deletedAt && s.endedAt === null).first()
}

/** Démarre une séance, ou renvoie celle déjà en cours. */
export async function startSession(template: Template | null): Promise<string> {
  // Une séance oubliée depuis des heures est close d'abord : on n'y ajoute pas celle du jour.
  await closeStaleSession()
  const current = await getActiveSession()
  if (current) return current.id
  const now = Date.now()
  const session: WorkoutSession = {
    id: newId(),
    name: template?.name ?? 'Séance libre',
    templateId: template?.id ?? null,
    exerciseIds: template ? [...template.exerciseIds] : [],
    day: localDay(),
    startedAt: now,
    endedAt: null,
    updatedAt: now,
    deletedAt: null,
  }
  await put('sessions', session)
  return session.id
}

export async function addExerciseToSession(sessionId: string, exerciseId: string): Promise<void> {
  const session = await db.sessions.get(sessionId)
  if (session && !session.exerciseIds.includes(exerciseId)) {
    await put('sessions', { ...session, exerciseIds: [...session.exerciseIds, exerciseId] })
  }
}

const liveSetsOf = (sessionId: string) =>
  db.sets
    .where('sessionId')
    .equals(sessionId)
    .filter((s) => !s.deletedAt)
    .toArray()

export async function logSet(
  sessionId: string,
  exerciseId: string,
  value: { weight: number; reps: number; effort: Effort | null; note: string },
): Promise<SetEntry> {
  const session = await db.sessions.get(sessionId)
  if (!session || session.deletedAt) throw new Error('Séance introuvable')
  const existing = (await liveSetsOf(sessionId)).filter((s) => s.exerciseId === exerciseId)
  const position = existing.reduce((max, s) => Math.max(max, s.position + 1), 0)
  const now = Date.now()
  if (!session.exerciseIds.includes(exerciseId)) await addExerciseToSession(sessionId, exerciseId)
  return put('sets', {
    id: newId(),
    sessionId,
    exerciseId,
    position,
    day: session.day,
    weight: Math.max(0, value.weight),
    reps: Math.max(0, Math.round(value.reps)),
    effort: value.effort,
    note: value.note.trim(),
    doneAt: now,
    updatedAt: now,
    deletedAt: null,
  })
}

export const deleteSet = (id: string) => softDelete('sets', id)

/** Marge après la dernière série quand une séance est close longtemps après (oubli). */
const AFTER_LAST_SET = 15 * 60_000

/** Une séance sans activité depuis ce délai est close toute seule. */
export const STALE_AFTER = 6 * 60 * 60_000

/** Termine la séance. Une séance sans aucune série est supprimée. */
export async function finishSession(sessionId: string, now: number = Date.now()): Promise<'saved' | 'empty'> {
  const session = await db.sessions.get(sessionId)
  if (!session || session.deletedAt) return 'empty'
  const sets = await liveSetsOf(sessionId)
  if (sets.length === 0) {
    await softDelete('sessions', sessionId)
    return 'empty'
  }
  // Séance oubliée ouverte : la fin retenue est peu après la dernière série, pas l'heure du clic.
  const lastDone = Math.max(...sets.map((s) => s.doneAt))
  await put('sessions', { ...session, endedAt: Math.min(now, lastDone + AFTER_LAST_SET) })
  return 'saved'
}

/** Au lancement : ferme la séance en cours si elle est restée ouverte sans activité. */
export async function closeStaleSession(now: number = Date.now()): Promise<void> {
  const session = await getActiveSession()
  if (!session) return
  const sets = await liveSetsOf(session.id)
  const lastActivity = Math.max(session.startedAt, ...sets.map((s) => s.doneAt))
  if (now - lastActivity > STALE_AFTER) await finishSession(session.id, now)
}

/** Abandonne la séance en cours et ses séries. */
export async function cancelSession(sessionId: string): Promise<void> {
  for (const s of await liveSetsOf(sessionId)) await softDelete('sets', s.id)
  await softDelete('sessions', sessionId)
}

/* Poids de corps : une valeur par jour */

export async function logBodyWeight(kg: number, day: string = localDay()): Promise<BodyWeight> {
  return put('bodyweights', { id: `poids-${day}`, day, kg: Math.round(kg * 10) / 10, updatedAt: 0, deletedAt: null })
}

/* Sauvegarde dans un fichier */

export interface Backup {
  app: 'dave-muscu'
  version: 1
  exportedAt: number
  profile: Profile | null
  tables: Record<SyncTable, Entity[]>
}

export async function exportBackup(): Promise<Backup> {
  const tables = {} as Record<SyncTable, Entity[]>
  for (const name of SYNC_TABLES) tables[name] = await table(name).toArray()
  return { app: 'dave-muscu', version: 1, exportedAt: Date.now(), profile: await getProfile(), tables }
}

const isRow = (value: unknown): value is Entity =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Entity).id === 'string' &&
  typeof (value as Entity).updatedAt === 'number'

/** Fusionne un fichier de sauvegarde : pour chaque ligne, la version la plus récente gagne. */
export async function importBackup(data: unknown): Promise<number> {
  const backup = data as Partial<Backup>
  if (backup?.app !== 'dave-muscu' || backup.version !== 1 || typeof backup.tables !== 'object' || backup.tables === null) {
    throw new Error("Ce fichier n'est pas une sauvegarde Dave Muscu.")
  }
  let merged = 0
  for (const name of SYNC_TABLES) {
    const rows = backup.tables[name]
    if (!Array.isArray(rows)) continue
    await db.transaction('rw', [table(name), db.outbox], async () => {
      for (const row of rows) {
        if (!isRow(row)) continue
        const current = await table(name).get(row.id)
        if (current && current.updatedAt >= row.updatedAt) continue
        await table(name).put(row)
        await db.outbox.put({ table: name, id: row.id })
        merged++
      }
    })
  }
  if (!(await getProfile()) && backup.profile) await saveProfile(backup.profile)
  return merged
}

/** Efface tout ce que l'appli a stocké sur ce téléphone. */
export async function clearAll(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear()
  })
}
