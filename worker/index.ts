import { authenticate, deleteMe, login, logout, register, updateMe } from './auth'
import { board, createGroup, friendProfile, joinGroup, leaveGroup, listGroups } from './groups'
import { HttpError, json, readJson } from './http'
import { sync } from './sync'

export interface Env {
  DB: D1Database
  ASSETS: Fetcher
}

const ID = '([A-Za-z0-9_-]{1,64})'
const GROUP_ACTION = new RegExp(`^/api/groups/${ID}/(board|leave)$`)
const GROUP_MEMBER = new RegExp(`^/api/groups/${ID}/members/${ID}$`)

async function route(request: Request, env: Env, url: URL): Promise<Response> {
  const { pathname } = url
  const method = request.method
  const db = env.DB

  if (method === 'POST' && pathname === '/api/register') return json(await register(db, await readJson(request)), 201)
  if (method === 'POST' && pathname === '/api/login') return json(await login(db, await readJson(request)))

  // Tout le reste demande une connexion.
  const user = await authenticate(db, request)

  if (pathname === '/api/me') {
    if (method === 'GET') return json(user)
    if (method === 'PATCH') return json(await updateMe(db, user, await readJson(request)))
    if (method === 'DELETE') {
      await deleteMe(db, user)
      return json({ ok: true })
    }
  }
  if (method === 'POST' && pathname === '/api/logout') {
    await logout(db, request)
    return json({ ok: true })
  }
  if (method === 'POST' && pathname === '/api/sync') return json(await sync(db, user, await readJson(request)))
  if (pathname === '/api/groups') {
    if (method === 'GET') return json(await listGroups(db, user))
    if (method === 'POST') return json(await createGroup(db, user, await readJson(request)), 201)
  }
  if (method === 'POST' && pathname === '/api/groups/join') return json(await joinGroup(db, user, await readJson(request)))

  const action = GROUP_ACTION.exec(pathname)
  if (action) {
    const [, groupId, verb] = action
    if (verb === 'board' && method === 'GET') return json(await board(db, user, groupId, url.searchParams.get('month')))
    if (verb === 'leave' && method === 'POST') {
      await leaveGroup(db, user, groupId)
      return json({ ok: true })
    }
  }
  const member = GROUP_MEMBER.exec(pathname)
  if (member && method === 'GET') return json(await friendProfile(db, user, member[1], member[2]))

  throw new HttpError(404, 'Adresse inconnue.')
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    try {
      return await route(request, env, url)
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status)
      console.error(error)
      return json({ error: 'Erreur du serveur. Réessaie plus tard.' }, 500)
    }
  },
} satisfies ExportedHandler<Env>
