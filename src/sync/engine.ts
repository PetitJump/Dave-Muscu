import { liveQuery, type Table } from 'dexie'
import { useSyncExternalStore } from 'react'
import { MAX_PUSH_ROWS, emptyChanges, type SyncResult } from '../data/api'
import { db } from '../data/db'
import { SYNC_TABLES, type Entity, type SyncTable } from '../data/types'
import { getAccount, getCursor } from './account'
import { ApiFailure, api } from './api'

// Synchronisation en arrière-plan : envoie la file des lignes modifiées, reçoit celles
// des autres appareils. Tout marche sans réseau : la file attend le retour du réseau.

export type SyncPhase = 'off' | 'idle' | 'syncing' | 'offline' | 'error'

export interface SyncState {
  phase: SyncPhase
  /** Heure de la dernière synchro réussie. */
  lastSync: number | null
  /** Lignes en attente d'envoi. */
  pending: number
  message: string | null
}

let state: SyncState = { phase: 'off', lastSync: null, pending: 0, message: null }
const listeners = new Set<() => void>()

function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getSyncState = () => state

export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribe, getSyncState)
}

const table = (name: SyncTable) => db.table(name) as Table<Entity, string>

let running: Promise<void> | null = null
let again = false

/** Lance une synchro, ou en redemande une à la fin de celle en cours. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    try {
      do {
        again = false
        await runOnce()
      } while (again)
    } finally {
      running = null
    }
  })()
  return running
}

async function runOnce(): Promise<void> {
  const account = await getAccount()
  if (!account?.token) {
    setState({ phase: 'off', pending: await db.outbox.count() })
    return
  }
  if (!navigator.onLine) {
    setState({ phase: 'offline', pending: await db.outbox.count() })
    return
  }
  setState({ phase: 'syncing', message: null })
  try {
    // Plusieurs tours : la file part par paquets, et le serveur peut paginer ce qu'il renvoie.
    for (let round = 0; round < 100; round++) {
      const pending = await db.outbox.limit(MAX_PUSH_ROWS).toArray()
      const changes = emptyChanges()
      const sentAt = new Map<string, number>()
      for (const p of pending) {
        const row = await table(p.table).get(p.id)
        if (!row) continue
        ;(changes[p.table] as Entity[]).push(row)
        sentAt.set(`${p.table}:${p.id}`, row.updatedAt)
      }

      const result = await api<SyncResult>('POST', '/sync', { cursor: await getCursor(), changes })

      await db.transaction('rw', [...SYNC_TABLES.map(table), db.outbox, db.meta], async () => {
        // Une ligne modifiée pendant l'envoi reste dans la file pour le tour suivant.
        for (const p of pending) {
          const row = await table(p.table).get(p.id)
          const sent = sentAt.get(`${p.table}:${p.id}`)
          if (!row || row.updatedAt === sent) await db.outbox.delete([p.table, p.id])
        }
        // Lignes des autres appareils : la version la plus récente gagne.
        for (const t of SYNC_TABLES) {
          for (const incoming of result.changes[t] as Entity[]) {
            const local = await table(t).get(incoming.id)
            if (local && local.updatedAt >= incoming.updatedAt) continue
            await table(t).put(incoming)
          }
        }
        await db.meta.put({ key: 'cursor', value: result.cursor })
      })

      if (!result.more && (await db.outbox.count()) === 0) break
      if (!result.more && pending.length === 0) break
    }
    const now = Date.now()
    await db.meta.put({ key: 'lastSync', value: now })
    setState({ phase: 'idle', lastSync: now, pending: await db.outbox.count(), message: null })
  } catch (error) {
    const pending = await db.outbox.count()
    if (error instanceof ApiFailure && error.offline) setState({ phase: 'offline', pending })
    else setState({ phase: 'error', pending, message: error instanceof Error ? error.message : 'La synchro a échoué.' })
  }
}

let timer: ReturnType<typeof setTimeout> | undefined

/** Synchro groupée peu après une écriture, pour ne pas appeler le serveur à chaque série. */
export function scheduleSync(delay = 2000) {
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delay)
}

/** Démarre la synchro automatique. Renvoie la fonction qui l'arrête. */
export function startAutoSync(): () => void {
  const onOnline = () => void syncNow()
  const onVisible = () => {
    if (document.visibilityState === 'visible') void syncNow()
  }
  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOnline)
  document.addEventListener('visibilitychange', onVisible)
  const watch = liveQuery(() => db.outbox.count()).subscribe({
    next: (pending) => {
      setState({ pending })
      if (pending > 0) scheduleSync()
    },
  })
  // Réception des autres appareils (téléphone et PC) même sans écriture locale.
  const interval = setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow()
  }, 3 * 60_000)
  void db.meta.get('lastSync').then((row) => setState({ lastSync: (row?.value as number | undefined) ?? null }))
  void syncNow()
  return () => {
    window.removeEventListener('online', onOnline)
    window.removeEventListener('offline', onOnline)
    document.removeEventListener('visibilitychange', onVisible)
    watch.unsubscribe()
    clearInterval(interval)
    clearTimeout(timer)
  }
}
