import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import worker, { type Env } from './index'
import { PULL_PAGE } from './sync'

// Tests de l'API contre une vraie base D1 locale (en mémoire), lancée par wrangler.

let dispose: () => Promise<void>
let env: Env

beforeAll(async () => {
  const proxy = await getPlatformProxy<Env>({ configPath: 'wrangler.jsonc', persist: false })
  dispose = proxy.dispose
  env = { DB: proxy.env.DB, ASSETS: { fetch: async () => new Response('appli') } as unknown as Fetcher }
  const schema = readFileSync('worker/migrations/0001_init.sql', 'utf8')
  for (const statement of schema.split(';').map((s) => s.trim()).filter(Boolean)) await env.DB.prepare(statement).run()
}, 60_000)

afterAll(async () => {
  await dispose?.()
})

async function call<T = Record<string, unknown>>(method: string, path: string, body?: unknown, token?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (token) headers.authorization = `Bearer ${token}`
  const response = await worker.fetch(
    new Request(`http://localhost${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }),
    env,
  )
  return { status: response.status, data: (await response.json()) as T }
}

const register = async (pseudo: string, chain = 'basic-fit') => {
  const res = await call<{ token: string; code: string; user: { id: string } }>('POST', '/api/register', { pseudo, chain })
  expect(res.status).toBe(201)
  return res.data
}

let counter = 0
const set = (exerciseId: string, day: string, weight: number, reps = 10, extra: Record<string, unknown> = {}) => ({
  id: `set-${++counter}`,
  sessionId: `s-${day}`,
  exerciseId,
  position: 0,
  day,
  weight,
  reps,
  effort: null,
  note: '',
  doneAt: Date.parse(`${day}T18:00:00Z`) + counter,
  updatedAt: 1000 + counter,
  deletedAt: null,
  ...extra,
})

const session = (day: string, ended = true) => ({
  id: `s-${day}`,
  name: 'Push',
  templateId: null,
  exerciseIds: ['chest-press'],
  day,
  startedAt: Date.parse(`${day}T18:00:00Z`),
  endedAt: ended ? Date.parse(`${day}T19:00:00Z`) : null,
  updatedAt: 1000,
  deletedAt: null,
})

const changes = (patch: Record<string, unknown[]>) => ({ exercises: [], templates: [], sessions: [], sets: [], bodyweights: [], ...patch })

describe('comptes', () => {
  it('crée un compte avec un code lisible et refuse un pseudo déjà pris', async () => {
    const res = await register('Léo')
    expect(res.code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{2}$/)
    const dup = await call('POST', '/api/register', { pseudo: '  léo ', chain: 'fitness-park' })
    expect(dup.status).toBe(409)
  })

  it('refuse un pseudo invalide ou une salle inconnue', async () => {
    expect((await call('POST', '/api/register', { pseudo: 'a', chain: 'basic-fit' })).status).toBe(400)
    expect((await call('POST', '/api/register', { pseudo: 'Valide', chain: 'autre' })).status).toBe(400)
    expect((await call('POST', '/api/register', { pseudo: '<script>', chain: 'basic-fit' })).status).toBe(400)
  })

  it('reconnecte avec le code tapé en minuscules et sans tirets', async () => {
    const { code } = await register('Inès', 'fitness-park')
    const res = await call<{ token: string; user: { pseudo: string } }>('POST', '/api/login', { pseudo: 'INÈS', code: code.replace(/-/g, '').toLowerCase() })
    expect(res.status).toBe(200)
    expect(res.data.user.pseudo).toBe('Inès')
    const me = await call<{ pseudo: string }>('GET', '/api/me', undefined, res.data.token)
    expect(me.data.pseudo).toBe('Inès')
  })

  it('bloque après dix codes faux', async () => {
    const { code } = await register('Noah')
    for (let i = 0; i < 10; i++) expect((await call('POST', '/api/login', { pseudo: 'Noah', code: 'AAAA-AAAA-AA' })).status).toBe(401)
    expect((await call('POST', '/api/login', { pseudo: 'Noah', code })).status).toBe(429)
  })

  it('refuse les appels sans jeton valide', async () => {
    expect((await call('GET', '/api/me')).status).toBe(401)
    expect((await call('GET', '/api/me', undefined, 'x'.repeat(43))).status).toBe(401)
  })

  it('change le pseudo, puis supprime le compte et ses données', async () => {
    const { token } = await register('Maël')
    expect((await call('PATCH', '/api/me', { pseudo: 'Maël B' }, token)).data).toMatchObject({ pseudo: 'Maël B' })
    await call('POST', '/api/sync', { cursor: 0, changes: changes({ sets: [set('chest-press', '2026-11-02', 60)] }) }, token)
    expect((await call('DELETE', '/api/me', undefined, token)).status).toBe(200)
    expect((await call('GET', '/api/me', undefined, token)).status).toBe(401)
    const left = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE pseudo = 'Maël B'").first<{ n: number }>()
    expect(left?.n).toBe(0)
  })
})

describe('synchro', () => {
  it('envoie depuis un appareil et retrouve tout sur un autre', async () => {
    const { token } = await register('Lou')
    const push = await call<{ cursor: number; rejected: number; changes: { sets: unknown[] } }>(
      'POST',
      '/api/sync',
      { cursor: 0, changes: changes({ sessions: [session('2026-11-02')], sets: [set('chest-press', '2026-11-02', 80), { id: 'mauvais' }] }) },
      token,
    )
    expect(push.status).toBe(200)
    expect(push.data.rejected).toBe(1)
    expect(push.data.changes.sets).toHaveLength(0)

    const other = await call<{ changes: { sets: { weight: number }[]; sessions: { exerciseIds: string[] }[] } }>(
      'POST',
      '/api/sync',
      { cursor: 0, changes: changes({}) },
      token,
    )
    expect(other.data.changes.sets[0].weight).toBe(80)
    expect(other.data.changes.sessions[0].exerciseIds).toEqual(['chest-press'])
  })

  it('garde la version la plus récente et propage les suppressions', async () => {
    const { token } = await register('Jade')
    const row = set('pec-deck', '2026-11-03', 40, 10, { id: 'set-jade', updatedAt: 5000 })
    await call('POST', '/api/sync', { cursor: 0, changes: changes({ sets: [row] }) }, token)
    await call('POST', '/api/sync', { cursor: 0, changes: changes({ sets: [{ ...row, weight: 99, updatedAt: 4000 }] }) }, token)
    await call('POST', '/api/sync', { cursor: 0, changes: changes({ sets: [{ ...row, deletedAt: 7000, updatedAt: 7000 }] }) }, token)
    const pull = await call<{ changes: { sets: { weight: number; deletedAt: number | null }[] } }>('POST', '/api/sync', { cursor: 0, changes: changes({}) }, token)
    expect(pull.data.changes.sets).toEqual([expect.objectContaining({ weight: 40, deletedAt: 7000 })])
  })

  it('pagine une grosse sauvegarde sans rien perdre ni doubler', async () => {
    const { token } = await register('Gros carnet')
    for (let batch = 0; batch < 4; batch++) {
      const rows = Array.from({ length: 400 }, (_, i) => set('presse-cuisses', '2026-10-01', 100 + i, 10, { id: `g-${batch}-${i}` }))
      expect((await call('POST', '/api/sync', { cursor: 0, changes: changes({ sets: rows }) }, token)).status).toBe(200)
    }
    const seen = new Set<string>()
    let cursor = 0
    let rounds = 0
    for (;;) {
      const res = await call<{ cursor: number; more: boolean; changes: { sets: { id: string }[] } }>('POST', '/api/sync', { cursor, changes: changes({}) }, token)
      for (const s of res.data.changes.sets) {
        expect(seen.has(s.id)).toBe(false)
        seen.add(s.id)
      }
      cursor = res.data.cursor
      rounds++
      if (!res.data.more) break
    }
    expect(seen.size).toBe(1600)
    expect(rounds).toBeGreaterThan(1600 / PULL_PAGE)
  })

  it('isole les carnets : même identifiant, comptes différents', async () => {
    const a = await register('Carnet A')
    const b = await register('Carnet B')
    const row = set('chest-press', '2026-11-05', 50, 10, { id: 'meme-id', updatedAt: 1000 })
    await call('POST', '/api/sync', { cursor: 0, changes: changes({ sets: [row] }) }, a.token)
    await call('POST', '/api/sync', { cursor: 0, changes: changes({ sets: [{ ...row, weight: 120, updatedAt: 9000 }] }) }, b.token)
    const pullA = await call<{ changes: { sets: { weight: number }[] } }>('POST', '/api/sync', { cursor: 0, changes: changes({}) }, a.token)
    expect(pullA.data.changes.sets).toEqual([expect.objectContaining({ weight: 50 })])
  })

  it('refuse un envoi trop gros', async () => {
    const { token } = await register('Pressé')
    const rows = Array.from({ length: 401 }, (_, i) => set('chest-press', '2026-10-01', 50, 10, { id: `t-${i}` }))
    expect((await call('POST', '/api/sync', { cursor: 0, changes: changes({ sets: rows }) }, token)).status).toBe(413)
  })
})

describe('groupes et classement', () => {
  it('crée, rejoint par code, classe et montre le profil d un ami sans son poids', async () => {
    const a = await register('Alex')
    const b = await register('Bilal', 'fitness-park')
    const created = await call<{ id: string; code: string }>('POST', '/api/groups', { name: 'Les amis' }, a.token)
    expect(created.status).toBe(201)
    const joined = await call<{ id: string; members: number }>('POST', '/api/groups/join', { code: created.data.code.toLowerCase().replace('-', ' ') }, b.token)
    expect(joined.data).toMatchObject({ id: created.data.id, members: 2 })

    // Octobre : référence. Novembre : le mois classé.
    await call(
      'POST',
      '/api/sync',
      {
        cursor: 0,
        changes: changes({
          sessions: [session('2026-10-20'), session('2026-11-02'), session('2026-11-04'), session('2026-11-06', false)],
          sets: [set('chest-press', '2026-10-20', 60), set('chest-press', '2026-11-04', 66)],
          templates: [{ id: 'tpl-a', name: 'Push', exerciseIds: ['chest-press', 'perso-x'], updatedAt: 1, deletedAt: null }],
          exercises: [{ id: 'perso-x', name: 'Mon exo', muscle: 'Dos', equipment: 'Poulie', updatedAt: 1, deletedAt: null }],
          bodyweights: [{ id: 'poids-2026-11-02', day: '2026-11-02', kg: 81, updatedAt: 1, deletedAt: null }],
        }),
      },
      a.token,
    )
    await call(
      'POST',
      '/api/sync',
      { cursor: 0, changes: changes({ sessions: [session('2026-11-03')], sets: [set('chest-press', '2026-11-03', 90)] }) },
      b.token,
    )

    const board = await call<{
      sessions: { userId: string; value: number }[]
      progress: { userId: string; value: number }[]
      loads: { exerciseId: string; rows: { userId: string; value: number }[] }[]
    }>('GET', `/api/groups/${created.data.id}/board?month=2026-11`, undefined, b.token)
    expect(board.status).toBe(200)
    expect(board.data.sessions).toEqual([
      { userId: a.user.id, value: 2 },
      { userId: b.user.id, value: 1 },
    ])
    expect(board.data.progress).toEqual([{ userId: a.user.id, value: 10 }])
    expect(board.data.loads[0]).toEqual({
      exerciseId: 'chest-press',
      rows: [
        { userId: b.user.id, value: 90 },
        { userId: a.user.id, value: 66 },
      ],
    })

    const friend = await call<Record<string, unknown>>('GET', `/api/groups/${created.data.id}/members/${a.user.id}`, undefined, b.token)
    expect(friend.status).toBe(200)
    expect(friend.data.templates).toEqual([{ id: 'tpl-a', name: 'Push', exerciseIds: ['chest-press', 'perso-x'] }])
    expect(friend.data.exercises).toEqual([{ id: 'perso-x', name: 'Mon exo', muscle: 'Dos', equipment: 'Poulie' }])
    expect(friend.data.records).toEqual([{ exerciseId: 'chest-press', weight: 66, reps: 10, day: '2026-11-04' }])
    expect(JSON.stringify(friend.data)).not.toContain('81')

    const outsider = await register('Curieux')
    expect((await call('GET', `/api/groups/${created.data.id}/board`, undefined, outsider.token)).status).toBe(404)
    expect((await call('GET', `/api/groups/${created.data.id}/members/${a.user.id}`, undefined, outsider.token)).status).toBe(404)

    expect((await call('POST', `/api/groups/${created.data.id}/leave`, undefined, b.token)).status).toBe(200)
    const list = await call<{ members: number }[]>('GET', '/api/groups', undefined, a.token)
    expect(list.data).toEqual([expect.objectContaining({ members: 1 })])
  })

  it('refuse un code de groupe inconnu ou mal formé', async () => {
    const { token } = await register('Perdu')
    expect((await call('POST', '/api/groups/join', { code: 'ZZZZ-ZZZZ' }, token)).status).toBe(404)
    expect((await call('POST', '/api/groups/join', { code: 'abc' }, token)).status).toBe(400)
  })
})
