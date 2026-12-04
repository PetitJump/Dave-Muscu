import type { ApiError } from '../data/api'
import { getAccount, saveAccount } from './account'

/** Échec d'un appel au serveur. status 0 : pas de réseau. */
export class ApiFailure extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }

  get offline() {
    return this.status === 0
  }
}

const TIMEOUT = 15_000

/**
 * Appel à l'API du serveur. Sans `token`, le jeton du compte enregistré est utilisé.
 * Un jeton refusé (401) est effacé : l'appli demandera de se reconnecter.
 */
export async function api<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
  const account = token === undefined ? await getAccount() : null
  const auth = token ?? account?.token
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT)
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${auth}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
  } catch {
    throw new ApiFailure('Pas de réseau. Réessaie quand tu es connecté.', 0)
  } finally {
    clearTimeout(timer)
  }
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    // Réponse vide ou illisible : traitée plus bas si le statut est une erreur.
  }
  if (!response.ok) {
    if (response.status === 401 && account?.token) await saveAccount({ ...account, token: '' })
    throw new ApiFailure((data as ApiError | null)?.error ?? 'Le serveur ne répond pas correctement. Réessaie plus tard.', response.status)
  }
  if (data === null) throw new ApiFailure('Le serveur ne répond pas correctement. Réessaie plus tard.', response.status)
  return data as T
}
