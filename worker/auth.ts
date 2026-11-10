import type { AuthResult, PublicUser } from '../src/data/api'
import type { Chain } from '../src/data/types'
import { formatCode, normalizeCode, randomCode, randomHex, randomToken, sameDigest, sha256 } from './crypto'
import { HttpError, asObject } from './http'

const CHAINS: Chain[] = ['basic-fit', 'fitness-park']

/** Après 10 échecs en 15 minutes sur un pseudo, la connexion est bloquée un moment. */
const MAX_FAILURES = 10
const FAILURE_WINDOW = 15 * 60_000

export function cleanPseudo(value: unknown): string {
  if (typeof value !== 'string') throw new HttpError(400, 'Choisis un pseudo.')
  const pseudo = value.normalize('NFC').trim().replace(/\s+/g, ' ')
  if (pseudo.length < 2 || pseudo.length > 24) throw new HttpError(400, 'Ton pseudo doit faire entre 2 et 24 caractères.')
  if (/[\u0000-\u001f\u007f<>]/.test(pseudo)) throw new HttpError(400, 'Ce pseudo contient des caractères interdits.')
  return pseudo
}

/** Clé d'unicité : « Léo » et « léo » sont le même pseudo. */
export const pseudoKey = (pseudo: string) => pseudo.normalize('NFKC').toLocaleLowerCase('fr')

export function cleanChain(value: unknown): Chain {
  if (!CHAINS.includes(value as Chain)) throw new HttpError(400, 'Choisis ta salle : Basic-Fit ou Fitness Park.')
  return value as Chain
}

async function issueToken(db: D1Database, userId: string): Promise<string> {
  const token = randomToken()
  await db
    .prepare('INSERT INTO tokens (token_hash, user_id, created_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, Date.now())
    .run()
  return token
}

const isUniqueError = (error: unknown) => String(error).includes('UNIQUE')

export async function register(db: D1Database, body: unknown): Promise<AuthResult> {
  const input = asObject(body)
  const pseudo = cleanPseudo(input.pseudo)
  const chain = cleanChain(input.chain)
  const key = pseudoKey(pseudo)
  const taken = await db.prepare('SELECT 1 FROM users WHERE pseudo_key = ?').bind(key).first()
  if (taken) throw new HttpError(409, 'Ce pseudo est déjà pris. Choisis-en un autre.')

  const code = randomCode(10)
  const salt = randomHex(16)
  const user: PublicUser = { id: crypto.randomUUID(), pseudo, chain }
  try {
    await db
      .prepare('INSERT INTO users (id, pseudo, pseudo_key, chain, code_salt, code_hash, sync_seq, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)')
      .bind(user.id, pseudo, key, chain, salt, await sha256(salt + code), Date.now())
      .run()
  } catch (error) {
    if (isUniqueError(error)) throw new HttpError(409, 'Ce pseudo est déjà pris. Choisis-en un autre.')
    throw error
  }
  return { user, token: await issueToken(db, user.id), code: formatCode(code) }
}

interface UserRow {
  id: string
  pseudo: string
  chain: Chain
  code_salt: string
  code_hash: string
}

export async function login(db: D1Database, body: unknown): Promise<AuthResult> {
  const input = asObject(body)
  if (typeof input.pseudo !== 'string' || typeof input.code !== 'string') throw new HttpError(400, 'Entre ton pseudo et ton code.')
  const key = pseudoKey(input.pseudo.normalize('NFC').trim().replace(/\s+/g, ' '))
  const now = Date.now()

  const attempts = await db
    .prepare('SELECT failures, window_start FROM login_attempts WHERE pseudo_key = ?')
    .bind(key)
    .first<{ failures: number; window_start: number }>()
  const inWindow = attempts !== null && now - attempts.window_start < FAILURE_WINDOW
  if (inWindow && attempts.failures >= MAX_FAILURES) throw new HttpError(429, "Trop d'essais. Réessaie dans un quart d'heure.")

  const user = await db.prepare('SELECT id, pseudo, chain, code_salt, code_hash FROM users WHERE pseudo_key = ?').bind(key).first<UserRow>()
  const ok = user !== null && sameDigest(await sha256(user.code_salt + normalizeCode(input.code)), user.code_hash)

  if (!ok) {
    await db
      .prepare(
        `INSERT INTO login_attempts (pseudo_key, failures, window_start) VALUES (?1, 1, ?2)
         ON CONFLICT(pseudo_key) DO UPDATE SET
           failures = CASE WHEN ?2 - window_start < ?3 THEN failures + 1 ELSE 1 END,
           window_start = CASE WHEN ?2 - window_start < ?3 THEN window_start ELSE ?2 END`,
      )
      .bind(key, now, FAILURE_WINDOW)
      .run()
    throw new HttpError(401, 'Pseudo ou code incorrect.')
  }

  await db.prepare('DELETE FROM login_attempts WHERE pseudo_key = ?').bind(key).run()
  return { user: { id: user.id, pseudo: user.pseudo, chain: user.chain }, token: await issueToken(db, user.id) }
}

function bearer(request: Request): string | null {
  const header = request.headers.get('authorization') ?? ''
  const match = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(header)
  return match ? match[1] : null
}

export async function authenticate(db: D1Database, request: Request): Promise<PublicUser> {
  const token = bearer(request)
  if (!token) throw new HttpError(401, 'Connecte-toi pour continuer.')
  const user = await db
    .prepare('SELECT u.id, u.pseudo, u.chain FROM tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?')
    .bind(await sha256(token))
    .first<PublicUser>()
  if (!user) throw new HttpError(401, 'Ta connexion a expiré. Reconnecte-toi.')
  return user
}

export async function logout(db: D1Database, request: Request): Promise<void> {
  const token = bearer(request)
  if (token) await db.prepare('DELETE FROM tokens WHERE token_hash = ?').bind(await sha256(token)).run()
}

export async function updateMe(db: D1Database, user: PublicUser, body: unknown): Promise<PublicUser> {
  const input = asObject(body)
  const pseudo = input.pseudo === undefined ? user.pseudo : cleanPseudo(input.pseudo)
  const chain = input.chain === undefined ? user.chain : cleanChain(input.chain)
  try {
    await db.prepare('UPDATE users SET pseudo = ?, pseudo_key = ?, chain = ? WHERE id = ?').bind(pseudo, pseudoKey(pseudo), chain, user.id).run()
  } catch (error) {
    if (isUniqueError(error)) throw new HttpError(409, 'Ce pseudo est déjà pris. Choisis-en un autre.')
    throw error
  }
  return { id: user.id, pseudo, chain }
}

/** Supprime le compte et toutes ses données, groupes compris quand il en était le dernier membre. */
export async function deleteMe(db: D1Database, user: PublicUser): Promise<void> {
  const tables = ['tokens', 'custom_exercises', 'templates', 'sessions', 'sets', 'bodyweights', 'group_members']
  await db.batch([
    ...tables.map((t) => db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(user.id)),
    db.prepare('DELETE FROM user_groups WHERE id NOT IN (SELECT group_id FROM group_members)'),
    db.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
  ])
}
