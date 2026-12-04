import { Trophy } from 'lucide-react'
import { useEffect } from 'react'
import type { Go } from '../App'
import { useExercises } from '../data/hooks'
import { localDay, monthKey, monthLabel } from '../domain/dates'
import { readSelected } from '../screens/Ranking'
import { useAccount } from '../sync/account'
import { fetchBoard, fetchGroups, useCachedBoard, useCachedGroups } from '../sync/actions'
import { fr } from '../ui'

/** Carte classement de l'accueil : le haut du classement des charges du groupe suivi. */
export function HomeBoard({ go }: { go: Go }) {
  const account = useAccount()
  const groups = useCachedGroups()
  const exercises = useExercises()
  const month = monthKey(localDay())
  const selected = readSelected()
  const group = groups?.find((g) => g.id === selected) ?? groups?.[0] ?? null
  const cached = useCachedBoard(group?.id ?? null, month)
  const token = account?.token

  useEffect(() => {
    if (token) fetchGroups().catch(() => undefined)
  }, [token])

  useEffect(() => {
    if (token && group) fetchBoard(group.id, month).catch(() => undefined)
  }, [token, group?.id, month])

  if (account === undefined) return null
  const load = cached?.board.loads[0]

  if (!token || !group || !cached || !load) {
    return (
      <section className="glass card home-board-invite">
        <Trophy size={22} strokeWidth={1.7} aria-hidden />
        <div>
          <h2>Classement entre potes</h2>
          <p>{!token ? 'Crée ton compte dans Profil pour te comparer à tes potes.' : !group ? 'Rejoins le groupe de tes potes avec leur code.' : 'Pas encore de charge ce mois-ci dans ton groupe.'}</p>
        </div>
        <button type="button" className="btn-small" onClick={() => go(token ? 'classement' : 'profil')}>
          {token ? 'Voir' : 'Profil'}
        </button>
      </section>
    )
  }

  const title = monthLabel(month).split(' ')[0]
  const memberOf = (id: string) => cached.board.members.find((m) => m.id === id)
  return (
    <section className="section">
      <div className="section-head">
        <h2>
          {title[0].toUpperCase() + title.slice(1)}, {group.name}
        </h2>
        <button type="button" className="link" onClick={() => go('classement')}>
          Voir tout
        </button>
      </div>
      <ol className="glass board" aria-label={`Charges du mois, ${exercises.get(load.exerciseId).name}`}>
        <li className="board-caption">{exercises.get(load.exerciseId).name}</li>
        {load.rows.slice(0, 4).map((row, i) => {
          const m = memberOf(row.userId)
          const me = row.userId === account?.userId
          const pseudo = m?.pseudo ?? 'Ancien membre'
          return (
            <li key={row.userId} className={me ? 'rank-row me' : 'rank-row'}>
              <span className="rank">{i + 1}</span>
              <span className="avatar">{Array.from(pseudo)[0]?.toUpperCase()}</span>
              <span className="who">{me ? 'Toi' : pseudo}</span>
              <span className="score">{fr(row.value)} kg</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
