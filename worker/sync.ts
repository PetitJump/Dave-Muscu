import { MAX_PUSH_ROWS, emptyChanges, type PublicUser, type SyncChanges, type SyncResult } from '../src/data/api'
import { SYNC_TABLES, type SyncTable } from '../src/data/types'
import { HttpError, asObject } from './http'
import { VALIDATORS, isRow } from './validate'

// Synchronisation : l'appareil envoie ses lignes modifiées et reçoit celles des autres appareils.
// Chaque envoi reçoit un numéro (sync_seq), et un appareil demande tout ce qui dépasse son curseur.
// Conflit : la version modifiée le plus récemment gagne.

type Row = Record<string, unknown>

interface Spec {
  table: string
  columns: string[]
  toDb: (r: Row) => unknown[]
  fromDb: (r: Row) => unknown
}

const meta = (r: Row) => ({ updatedAt: r.updated_at, deletedAt: r.deleted_at })

const SPECS: Record<SyncTable, Spec> = {
  exercises: {
    table: 'custom_exercises',
    columns: ['name', 'muscle', 'equipment'],
    toDb: (r) => [String(r.name).trim(), r.muscle, r.equipment],
    fromDb: (r) => ({ id: r.id, name: r.name, muscle: r.muscle, equipment: r.equipment, ...meta(r) }),
  },
  templates: {
    table: 'templates',
    columns: ['name', 'exercise_ids'],
    toDb: (r) => [String(r.name).trim(), JSON.stringify(r.exerciseIds)],
    fromDb: (r) => ({ id: r.id, name: r.name, exerciseIds: JSON.parse(String(r.exercise_ids)), ...meta(r) }),
  },
  sessions: {
    table: 'sessions',
    columns: ['name', 'template_id', 'exercise_ids', 'day', 'started_at', 'ended_at'],
    toDb: (r) => [String(r.name).trim(), r.templateId, JSON.stringify(r.exerciseIds), r.day, r.startedAt, r.endedAt],
    fromDb: (r) => ({
      id: r.id,
      name: r.name,
      templateId: r.template_id,
      exerciseIds: JSON.parse(String(r.exercise_ids)),
      day: r.day,
      startedAt: r.started_at,
      endedAt: r.ended_at,
      ...meta(r),
    }),
  },
  sets: {
    table: 'sets',
    columns: ['session_id', 'exercise_id', 'position', 'day', 'weight', 'reps', 'effort', 'note', 'done_at'],
    toDb: (r) => [r.sessionId, r.exerciseId, r.position, r.day, r.weight, r.reps, r.effort, r.note, r.doneAt],
    fromDb: (r) => ({
      id: r.id,
      sessionId: r.session_id,
      exerciseId: r.exercise_id,
      position: r.position,
      day: r.day,
      weight: r.weight,
      reps: r.reps,
      effort: r.effort,
      note: r.note,
      doneAt: r.done_at,
      ...meta(r),
    }),
  },
  bodyweights: {
    table: 'bodyweights',
    columns: ['day', 'kg'],
    toDb: (r) => [r.day, r.kg],
    fromDb: (r) => ({ id: r.id, day: r.day, kg: r.kg, ...meta(r) }),
  },
}

function upsertSql({ table, columns }: Spec): string {
  const all = ['user_id', 'id', ...columns, 'updated_at', 'deleted_at', 'seq']
  const updates = [...columns, 'updated_at', 'deleted_at', 'seq'].map((c) => `${c} = excluded.${c}`).join(', ')
  return `INSERT INTO ${table} (${all.join(', ')}) VALUES (${all.map(() => '?').join(', ')})
    ON CONFLICT(user_id, id) DO UPDATE SET ${updates}
    WHERE excluded.updated_at > ${table}.updated_at`
}

const UPSERT = Object.fromEntries(SYNC_TABLES.map((t) => [t, upsertSql(SPECS[t])])) as Record<SyncTable, string>

/** Lignes renvoyées au plus par table et par synchro. */
export const PULL_PAGE = 1000

export async function sync(db: D1Database, user: PublicUser, body: unknown): Promise<SyncResult> {
  const input = asObject(body)
  const cursor = input.cursor
  if (!Number.isInteger(cursor) || (cursor as number) < 0) throw new HttpError(400, 'Curseur de synchro invalide.')
  const changes = asObject(input.changes ?? {})

  const accepted: [SyncTable, Row][] = []
  let rejected = 0
  let total = 0
  for (const t of SYNC_TABLES) {
    const rows = changes[t] ?? []
    if (!Array.isArray(rows)) throw new HttpError(400, 'Requête illisible.')
    total += rows.length
    for (const row of rows) {
      if (isRow(row) && VALIDATORS[t](row)) accepted.push([t, row])
      else rejected++
    }
  }
  if (total > MAX_PUSH_ROWS) throw new HttpError(413, `Pas plus de ${MAX_PUSH_ROWS} lignes par envoi.`)

  // Numéro de cet envoi. Les lignes qu'il écrit ne sont pas renvoyées à l'appareil qui les envoie.
  let written = -1
  if (accepted.length > 0) {
    const next = await db.prepare('UPDATE users SET sync_seq = sync_seq + 1 WHERE id = ? RETURNING sync_seq').bind(user.id).first<{ sync_seq: number }>()
    if (!next) throw new HttpError(401, 'Compte introuvable. Reconnecte-toi.')
    written = next.sync_seq
    await db.batch(accepted.map(([t, row]) => db.prepare(UPSERT[t]).bind(user.id, row.id, ...SPECS[t].toDb(row), row.updatedAt, row.deletedAt, written)))
  }

  const [latest, ...pages] = await db.batch<Row>([
    db.prepare('SELECT sync_seq FROM users WHERE id = ?').bind(user.id),
    ...SYNC_TABLES.map((t) =>
      db.prepare(`SELECT * FROM ${SPECS[t].table} WHERE user_id = ? AND seq > ? AND seq != ? ORDER BY seq LIMIT ${PULL_PAGE}`).bind(user.id, cursor, written),
    ),
  ])
  const userSeq = Number(latest.results[0]?.sync_seq ?? 0)

  // Une table pleine peut avoir coupé un envoi en deux : on s'arrête avant son dernier numéro.
  let boundary = Infinity
  pages.forEach((page) => {
    if (page.results.length === PULL_PAGE) boundary = Math.min(boundary, Number(page.results[PULL_PAGE - 1].seq))
  })
  const more = boundary !== Infinity

  const out = emptyChanges() as unknown as Record<SyncTable, unknown[]>
  SYNC_TABLES.forEach((t, i) => {
    for (const row of pages[i].results) {
      if (!more || Number(row.seq) < boundary) out[t].push(SPECS[t].fromDb(row))
    }
  })

  return { cursor: more ? boundary - 1 : userSeq, changes: out as unknown as SyncChanges, more, rejected }
}
