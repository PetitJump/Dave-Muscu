import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import type { Chain } from '../data/types'

/** Compte en ligne de la personne. Le jeton est vide quand la connexion a expiré. */
export interface Account {
  userId: string
  pseudo: string
  chain: Chain
  token: string
  /** Code de connexion, gardé sur ce téléphone pour pouvoir l'afficher dans Profil. */
  code: string | null
}

export async function getAccount(): Promise<Account | null> {
  return ((await db.meta.get('account'))?.value as Account | undefined) ?? null
}

export const saveAccount = (account: Account) => db.meta.put({ key: 'account', value: account })

/** `undefined` pendant le chargement, `null` sans compte. */
export function useAccount(): Account | null | undefined {
  return useLiveQuery(getAccount)
}

export async function getCursor(): Promise<number> {
  return Number((await db.meta.get('cursor'))?.value ?? 0)
}
