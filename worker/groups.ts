import type { Board, BoardRow, FriendProfile, GroupSummary, Member, PublicUser, SharedExercise } from '../src/data/api'
import { formatCode, normalizeCode, randomCode } from './crypto'
import { HttpError, asObject } from './http'

const MAX_GROUPS_PER_USER = 10
const MAX_MEMBERS = 50
/** Exercices montrés au plus dans le classement des charges. */
const MAX_LOAD_BOARDS = 12

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

interface GroupRow {
  id: string
  name: string
  code: string
  members: number
}

const summary = (g: GroupRow): GroupSummary => ({ id: g.id, name: g.name, code: formatCode(g.code), members: Number(g.members) })

const GROUP_SELECT = `SELECT g.id, g.name, g.code, (SELECT COUNT(*) FROM group_members c WHERE c.group_id = g.id) AS members FROM user_groups g`

export async function listGroups(db: D1Database, user: PublicUser): Promise<GroupSummary[]> {
  const { results } = await db
    .prepare(`${GROUP_SELECT} JOIN group_members m ON m.group_id = g.id WHERE m.user_id = ? ORDER BY m.joined_at`)
    .bind(user.id)
    .all<GroupRow>()
  return results.map(summary)
}

function cleanGroupName(value: unknown): string {
  if (typeof value !== 'string') throw new HttpError(400, 'Donne un nom au groupe.')
  const name = value.normalize('NFC').trim().replace(/\s+/g, ' ')
  if (name.length < 2 || name.length > 30) throw new HttpError(400, 'Le nom du groupe doit faire entre 2 et 30 caractères.')
  if (/[\u0000-\u001f\u007f<>]/.test(name)) throw new HttpError(400, 'Ce nom contient des caractères interdits.')
  return name
}

async function groupCount(db: D1Database, userId: string): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM group_members WHERE user_id = ?').bind(userId).first<{ n: number }>()
  return Number(row?.n ?? 0)
}

export async function createGroup(db: D1Database, user: PublicUser, body: unknown): Promise<GroupSummary> {
  const name = cleanGroupName(asObject(body).name)
  if ((await groupCount(db, user.id)) >= MAX_GROUPS_PER_USER) throw new HttpError(400, `Pas plus de ${MAX_GROUPS_PER_USER} groupes par personne.`)
  const id = crypto.randomUUID()
  const now = Date.now()
  // Un code déjà pris est très improbable : on retente avec un autre.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode(8)
    try {
      await db.batch([
        db.prepare('INSERT INTO user_groups (id, name, code, created_by, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, name, code, user.id, now),
        db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').bind(id, user.id, now),
      ])
      return { id, name, code: formatCode(code), members: 1 }
    } catch (error) {
      if (!String(error).includes('UNIQUE')) throw error
    }
  }
  throw new HttpError(500, "Le groupe n'a pas pu être créé. Réessaie.")
}

export async function joinGroup(db: D1Database, user: PublicUser, body: unknown): Promise<GroupSummary> {
  const raw = asObject(body).code
  const code = typeof raw === 'string' ? normalizeCode(raw) : ''
  if (code.length !== 8) throw new HttpError(400, 'Un code de groupe a 8 caractères, comme ABCD-EFGH.')
  const group = await db.prepare(`${GROUP_SELECT} WHERE g.code = ?`).bind(code).first<GroupRow>()
  if (!group) throw new HttpError(404, 'Aucun groupe avec ce code. Vérifie-le avec tes potes.')
  const already = await db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?').bind(group.id, user.id).first()
  if (already) return summary(group)
  if (Number(group.members) >= MAX_MEMBERS) throw new HttpError(400, 'Ce groupe est complet.')
  if ((await groupCount(db, user.id)) >= MAX_GROUPS_PER_USER) throw new HttpError(400, `Pas plus de ${MAX_GROUPS_PER_USER} groupes par personne.`)
  await db.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').bind(group.id, user.id, Date.now()).run()
  return summary({ ...group, members: Number(group.members) + 1 })
}

export async function leaveGroup(db: D1Database, user: PublicUser, groupId: string): Promise<void> {
  await requireMember(db, groupId, user.id)
  await db.batch([
    db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').bind(groupId, user.id),
    db.prepare('DELETE FROM user_groups WHERE id = ? AND NOT EXISTS (SELECT 1 FROM group_members WHERE group_id = ?)').bind(groupId, groupId),
  ])
}

async function requireMember(db: D1Database, groupId: string, userId: string): Promise<void> {
  const ok = await db.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?').bind(groupId, userId).first()
  if (!ok) throw new HttpError(404, 'Groupe introuvable.')
}

/** Premier jour du mois, premier jour du mois suivant, et début de la période de référence (90 jours avant). */
function monthBounds(month: string) {
  const [y, m] = month.split('-').map(Number)
  const day = (d: Date) => d.toISOString().slice(0, 10)
  return {
    start: day(new Date(Date.UTC(y, m - 1, 1))),
    end: day(new Date(Date.UTC(y, m, 1))),
    lookback: day(new Date(Date.UTC(y, m - 1, 1 - 90))),
  }
}

const desc = (rows: BoardRow[]) => rows.sort((a, b) => b.value - a.value)

export async function board(db: D1Database, user: PublicUser, groupId: string, monthParam: string | null): Promise<Board> {
  await requireMember(db, groupId, user.id)
  const month = monthParam ?? new Date().toISOString().slice(0, 7)
  if (!MONTH.test(month)) throw new HttpError(400, 'Mois invalide.')
  const { start, end, lookback } = monthBounds(month)
  const inGroup = 'user_id IN (SELECT user_id FROM group_members WHERE group_id = ?1)'

  const [group, members, sessions, loads, progress] = await db.batch<Record<string, unknown>>([
    db.prepare(`${GROUP_SELECT} WHERE g.id = ?1`).bind(groupId),
    db.prepare('SELECT u.id, u.pseudo, u.chain FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ?1 ORDER BY m.joined_at').bind(groupId),
    db
      .prepare(
        `SELECT user_id, COUNT(*) AS value FROM sessions
         WHERE ${inGroup} AND deleted_at IS NULL AND ended_at IS NOT NULL AND day >= ?2 AND day < ?3
         GROUP BY user_id`,
      )
      .bind(groupId, start, end),
    db
      .prepare(
        `SELECT user_id, exercise_id, MAX(weight) AS value FROM sets
         WHERE ${inGroup} AND deleted_at IS NULL AND day >= ?2 AND day < ?3 AND weight > 0 AND exercise_id NOT LIKE 'perso-%'
         GROUP BY user_id, exercise_id`,
      )
      .bind(groupId, start, end),
    // Progression : meilleure série du mois (1RM estimé, ou répétitions sans charge)
    // comparée à la meilleure série du dernier jour où l'exercice avait été fait avant le mois.
    db
      .prepare(
        `WITH scored AS (
           SELECT user_id, exercise_id, day,
                  CASE WHEN weight > 0 THEN weight * (1 + reps / 30.0) ELSE reps END AS score
           FROM sets WHERE ${inGroup} AND deleted_at IS NULL AND day >= ?2 AND day < ?4
         ),
         month_best AS (
           SELECT user_id, exercise_id, MAX(score) AS best FROM scored WHERE day >= ?3 GROUP BY user_id, exercise_id
         ),
         last_day AS (
           SELECT user_id, exercise_id, MAX(day) AS day FROM scored WHERE day < ?3 GROUP BY user_id, exercise_id
         ),
         reference AS (
           SELECT s.user_id, s.exercise_id, MAX(s.score) AS ref
           FROM scored s JOIN last_day l ON l.user_id = s.user_id AND l.exercise_id = s.exercise_id AND l.day = s.day
           GROUP BY s.user_id, s.exercise_id
         )
         SELECT b.user_id, AVG((b.best - r.ref) * 100.0 / r.ref) AS value
         FROM month_best b JOIN reference r ON r.user_id = b.user_id AND r.exercise_id = b.exercise_id
         WHERE r.ref > 0
         GROUP BY b.user_id`,
      )
      .bind(groupId, lookback, start, end),
  ])

  const byExercise = new Map<string, BoardRow[]>()
  for (const row of loads.results) {
    const list = byExercise.get(String(row.exercise_id)) ?? []
    list.push({ userId: String(row.user_id), value: Number(row.value) })
    byExercise.set(String(row.exercise_id), list)
  }

  return {
    group: summary(group.results[0] as unknown as GroupRow),
    month,
    members: members.results as unknown as Member[],
    sessions: desc(sessions.results.map((r) => ({ userId: String(r.user_id), value: Number(r.value) }))),
    progress: desc(progress.results.map((r) => ({ userId: String(r.user_id), value: Math.round(Number(r.value) * 10) / 10 }))),
    loads: [...byExercise.entries()]
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .slice(0, MAX_LOAD_BOARDS)
      .map(([exerciseId, rows]) => ({ exerciseId, rows: desc(rows) })),
  }
}

/** Profil d'un membre vu par un autre membre du même groupe : records et séances, rien d'autre. */
export async function friendProfile(db: D1Database, user: PublicUser, groupId: string, memberId: string): Promise<FriendProfile> {
  await requireMember(db, groupId, user.id)
  await requireMember(db, groupId, memberId)
  const [member, records, templates, exercises] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT id, pseudo, chain FROM users WHERE id = ?').bind(memberId),
    // Avec MAX, SQLite prend les autres colonnes de la ligne gagnante : reps et jour du record.
    db
      .prepare(
        `SELECT exercise_id, MAX(weight) AS weight, reps, day FROM sets
         WHERE user_id = ? AND deleted_at IS NULL AND weight > 0
         GROUP BY exercise_id ORDER BY COUNT(*) DESC LIMIT 30`,
      )
      .bind(memberId),
    db.prepare('SELECT id, name, exercise_ids FROM templates WHERE user_id = ? AND deleted_at IS NULL ORDER BY name').bind(memberId),
    db.prepare('SELECT id, name, muscle, equipment FROM custom_exercises WHERE user_id = ? AND deleted_at IS NULL').bind(memberId),
  ])
  const list = templates.results.map((t) => ({ id: String(t.id), name: String(t.name), exerciseIds: JSON.parse(String(t.exercise_ids)) as string[] }))
  const used = new Set(list.flatMap((t) => t.exerciseIds))
  return {
    member: member.results[0] as unknown as Member,
    records: records.results.map((r) => ({ exerciseId: String(r.exercise_id), weight: Number(r.weight), reps: Number(r.reps), day: String(r.day) })),
    templates: list,
    exercises: (exercises.results as unknown as SharedExercise[]).filter((e) => used.has(e.id)),
  }
}
