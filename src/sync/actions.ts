import { useLiveQuery } from 'dexie-react-hooks'
import type { AuthResult, Board, FriendProfile, GroupSummary, PublicUser } from '../data/api'
import { db } from '../data/db'
import { clearAll, createCustomExercise, createTemplate, getProfile, saveProfile } from '../data/repo'
import type { Chain, Template } from '../data/types'
import { getAccount, saveAccount, type Account } from './account'
import { api } from './api'
import { syncNow } from './engine'

// Actions liées au compte en ligne, aux groupes et au classement.

/** Code tapé à la main remis au format XXXX-XXXX-XX. */
export function formatPersonalCode(input: string): string {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return clean.match(/.{1,4}/g)?.join('-') ?? clean
}

/** Le profil local suit le compte : pseudo et salle. Les machines masquées restent. */
async function alignProfile(user: PublicUser): Promise<void> {
  const current = await getProfile()
  await saveProfile({ pseudo: user.pseudo, chain: user.chain, createdAt: current?.createdAt ?? Date.now(), hidden: current?.hidden ?? [] })
}

/** Crée le compte. Rien n'est enregistré ici : `keepAccount` le fait après l'affichage du code. */
export const register = (pseudo: string, chain: Chain) => api<AuthResult>('POST', '/register', { pseudo, chain }, '')

/** Enregistre le compte créé sur ce téléphone et envoie les données déjà notées. */
export async function keepAccount(result: AuthResult): Promise<void> {
  const account: Account = { userId: result.user.id, pseudo: result.user.pseudo, chain: result.user.chain, token: result.token, code: result.code ?? null }
  await saveAccount(account)
  await alignProfile(result.user)
  void syncNow()
}

/** Connexion à un compte existant, puis récupération de tout son historique. */
export async function signIn(pseudo: string, code: string): Promise<void> {
  const result = await api<AuthResult>('POST', '/login', { pseudo, code }, '')
  const formatted = formatPersonalCode(code)
  await saveAccount({ userId: result.user.id, pseudo: result.user.pseudo, chain: result.user.chain, token: result.token, code: formatted })
  await alignProfile(result.user)
  await syncNow()
}

/** Changements en attente d'envoi : perdus si l'on se déconnecte avant de les envoyer. */
export const pendingChanges = () => db.outbox.count()

/** Envoie ce qui reste, prévient le serveur, puis efface tout de ce téléphone. */
export async function signOut(): Promise<void> {
  await syncNow()
  try {
    await api('POST', '/logout')
  } catch {
    // Hors ligne : le jeton restera valable côté serveur, il n'est plus sur ce téléphone.
  }
  await clearAll()
}

/** Supprime définitivement le compte en ligne et les données de ce téléphone. */
export async function deleteAccount(): Promise<void> {
  await api('DELETE', '/me')
  await clearAll()
}

export async function updateAccount(patch: { pseudo?: string; chain?: Chain }): Promise<void> {
  const user = await api<PublicUser>('PATCH', '/me', patch)
  const account = await getAccount()
  if (account) await saveAccount({ ...account, pseudo: user.pseudo, chain: user.chain })
  await alignProfile(user)
}

/* Groupes et classement, gardés en mémoire pour rester visibles hors ligne. */

export async function fetchGroups(): Promise<GroupSummary[]> {
  const groups = await api<GroupSummary[]>('GET', '/groups')
  await db.meta.put({ key: 'groups', value: groups })
  return groups
}

export function useCachedGroups(): GroupSummary[] | undefined {
  return useLiveQuery(async () => ((await db.meta.get('groups'))?.value as GroupSummary[] | undefined) ?? [])
}

export async function createGroup(name: string): Promise<GroupSummary> {
  const group = await api<GroupSummary>('POST', '/groups', { name })
  await fetchGroups()
  return group
}

export async function joinGroup(code: string): Promise<GroupSummary> {
  const group = await api<GroupSummary>('POST', '/groups/join', { code })
  await fetchGroups()
  return group
}

export async function leaveGroup(groupId: string): Promise<void> {
  await api('POST', `/groups/${encodeURIComponent(groupId)}/leave`)
  await db.meta.where('key').startsWith(`board:${groupId}:`).delete()
  await fetchGroups()
}

export interface CachedBoard {
  board: Board
  fetchedAt: number
}

export async function fetchBoard(groupId: string, month: string): Promise<Board> {
  const board = await api<Board>('GET', `/groups/${encodeURIComponent(groupId)}/board?month=${month}`)
  await db.meta.put({ key: `board:${groupId}:${month}`, value: { board, fetchedAt: Date.now() } satisfies CachedBoard })
  return board
}

/** Dernier classement reçu pour ce groupe et ce mois, même hors ligne. */
export function useCachedBoard(groupId: string | null, month: string): CachedBoard | null | undefined {
  return useLiveQuery(
    async () => (groupId ? (((await db.meta.get(`board:${groupId}:${month}`))?.value as CachedBoard | undefined) ?? null) : null),
    [groupId, month],
  )
}

export const fetchFriend = (groupId: string, memberId: string) =>
  api<FriendProfile>('GET', `/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`)

/**
 * Copie une séance d'un pote dans les siennes. Ses exercices perso sont recréés
 * chez soi, pour que la séance copiée ne dépende pas de son compte.
 */
export async function copyFriendTemplate(profile: FriendProfile, templateId: string): Promise<Template> {
  const template = profile.templates.find((t) => t.id === templateId)
  if (!template) throw new Error('Séance introuvable.')
  const mapped: string[] = []
  for (const id of template.exerciseIds) {
    const custom = profile.exercises.find((e) => e.id === id)
    if (!custom) mapped.push(id)
    else mapped.push((await createCustomExercise(custom.name, custom.muscle, custom.equipment)).id)
  }
  return createTemplate(template.name, mapped)
}
