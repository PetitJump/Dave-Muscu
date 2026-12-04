import { Check, CopyPlus, LogOut, Plus, Trophy } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { CodeBox, copyText } from '../components/CodeBox'
import type { Board, FriendProfile, GroupSummary } from '../data/api'
import { useExercises } from '../data/hooks'
import { CHAIN_LABEL } from '../data/types'
import { localDay, monthKey, monthLabel, shortDay } from '../domain/dates'
import { useAccount, type Account } from '../sync/account'
import { copyFriendTemplate, createGroup, fetchBoard, fetchFriend, fetchGroups, joinGroup, leaveGroup, useCachedBoard, useCachedGroups } from '../sync/actions'
import { ApiFailure } from '../sync/api'
import '../styles/ranking.css'
import { Chips, Segmented, Sheet, fr } from '../ui'

// Classement entre potes. Pour l'instant : seulement les charges, machine par machine.
// Le classement de régularité commence en décembre.

export const SELECTED_KEY = 'dave-muscu:groupe'

export function readSelected(): string | null {
  try {
    return localStorage.getItem(SELECTED_KEY)
  } catch {
    return null
  }
}

function writeSelected(id: string) {
  try {
    localStorage.setItem(SELECTED_KEY, id)
  } catch {
    // Stockage indisponible : le premier groupe sera affiché.
  }
}

const message = (err: unknown) => (err instanceof Error ? err.message : "Ça n'a pas marché. Réessaie.")
const time = (at: number) => new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

function resetLine(month: string): string {
  const [year, index] = month.split('-').map(Number)
  const next = new Date(year, index, 1).toLocaleDateString('fr-FR', { month: 'long' })
  const label = monthLabel(month)
  return `${label[0].toUpperCase()}${label.slice(1)}, remise à zéro le 1er ${next}`
}

/** Fenêtre pour rejoindre un groupe avec son code, ou en créer un. */
function GroupSheet({ onDone, onClose }: { onDone: (group: GroupSummary, created: boolean) => void; onClose: () => void }) {
  const [mode, setMode] = useState<'rejoindre' | 'creer'>('rejoindre')
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<GroupSummary | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (mode === 'rejoindre') onDone(await joinGroup(value), false)
      else {
        const group = await createGroup(value)
        setCreated(group)
        onDone(group, true)
      }
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  if (created) {
    return (
      <Sheet title={created.name} subtitle="Partage ce code à tes potes pour qu'ils rejoignent le groupe" onClose={onClose}>
        <div className="sheet-body">
          <CodeBox code={created.code} />
          <button type="button" className="btn-primary" onClick={onClose}>
            Terminé
          </button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet title="Groupes" subtitle="Un code suffit pour entrer dans un groupe" onClose={onClose}>
      <form className="sheet-body" onSubmit={submit} noValidate>
        <Segmented
          label="Action"
          value={mode}
          onChange={(next) => {
            setMode(next)
            setValue('')
            setError('')
          }}
          options={[
            { value: 'rejoindre', label: 'Rejoindre' },
            { value: 'creer', label: 'Créer' },
          ]}
        />
        <label className="form-row">
          <span>{mode === 'rejoindre' ? 'Code du groupe' : 'Nom du groupe'}</span>
          <input
            className={mode === 'rejoindre' ? 'field field-code' : 'field'}
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError('')
            }}
            placeholder={mode === 'rejoindre' ? 'ABCD-EFGH' : 'Les potes de la salle'}
            autoCapitalize={mode === 'rejoindre' ? 'characters' : 'sentences'}
            autoComplete="off"
            maxLength={mode === 'rejoindre' ? 12 : 30}
            autoFocus
          />
        </label>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Un instant…' : mode === 'rejoindre' ? 'Rejoindre le groupe' : 'Créer le groupe'}
        </button>
        {error && (
          <p className="form-note account-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  )
}

/** Fiche d'un membre : ses records et ses séances, copiables. */
function FriendSheet({ groupId, memberId, me, onClose }: { groupId: string; memberId: string; me: boolean; onClose: () => void }) {
  const exercises = useExercises()
  const [profile, setProfile] = useState<FriendProfile | null>(null)
  const [error, setError] = useState('')
  const [copying, setCopying] = useState<string | null>(null)
  const [copied, setCopied] = useState<string[]>([])

  useEffect(() => {
    let alive = true
    fetchFriend(groupId, memberId).then(
      (p) => alive && setProfile(p),
      (err) => alive && setError(message(err)),
    )
    return () => {
      alive = false
    }
  }, [groupId, memberId])

  const title = profile ? (me ? 'Tes records' : profile.member.pseudo) : 'Profil'
  return (
    <Sheet
      title={title}
      subtitle={profile ? CHAIN_LABEL[profile.member.chain] : undefined}
      icon={profile ? <span className="avatar">{Array.from(profile.member.pseudo)[0]?.toUpperCase()}</span> : undefined}
      onClose={onClose}
      tall
    >
      <div className="friend-scroll">
        {!profile && !error && <p className="form-note">Chargement…</p>}
        {error && (
          <p className="form-note account-error" role="alert">
            {error}
          </p>
        )}
        {profile && (
          <>
            <h3 className="friend-title">Records</h3>
            {profile.records.length === 0 && <p className="form-note">Pas encore de record.</p>}
            <ul className="records">
              {profile.records.map((r) => (
                <li key={r.exerciseId}>
                  <span>
                    <strong>{exercises.get(r.exerciseId).name}</strong>
                    <small>{shortDay(r.day)}</small>
                  </span>
                  <span className="score">
                    {fr(r.weight)} kg <small>× {r.reps}</small>
                  </span>
                </li>
              ))}
            </ul>
            {!me && (
              <>
                <h3 className="friend-title">Ses séances</h3>
                {profile.templates.length === 0 && <p className="form-note">Aucune séance créée pour l'instant.</p>}
                <ul className="friend-templates">
                  {profile.templates.map((t) => {
                    const done = copied.includes(t.id)
                    const names = t.exerciseIds.map((id) => profile.exercises.find((e) => e.id === id)?.name ?? exercises.get(id).name)
                    return (
                      <li key={t.id}>
                        <span>
                          <strong>{t.name}</strong>
                          <small>
                            {names.slice(0, 3).join(', ')}
                            {names.length > 3 ? `, et ${names.length - 3} autres` : ''}
                          </small>
                        </span>
                        <button
                          type="button"
                          className="btn-small"
                          disabled={done || copying !== null}
                          onClick={async () => {
                            if (copying !== null) return
                            setCopying(t.id)
                            try {
                              await copyFriendTemplate(profile, t.id)
                              setCopied((list) => [...list, t.id])
                            } catch (err) {
                              setError(message(err))
                            } finally {
                              setCopying(null)
                            }
                          }}
                        >
                          {done ? <Check size={15} aria-hidden /> : <CopyPlus size={15} aria-hidden />}
                          {done ? 'Copiée' : 'Copier'}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {copied.length > 0 && <p className="form-note">Ajoutée à Mes séances, sur l'accueil.</p>}
              </>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}

/** Classement des charges du mois pour un groupe. */
function LoadsBoard({ group, account }: { group: GroupSummary; account: Account }) {
  const exercises = useExercises()
  const month = monthKey(localDay())
  const cached = useCachedBoard(group.id, month)
  const [status, setStatus] = useState<'loading' | 'ok' | 'offline' | 'error'>('loading')
  const [error, setError] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [member, setMember] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setStatus('loading')
    fetchBoard(group.id, month).then(
      () => alive && setStatus('ok'),
      (err) => {
        if (!alive) return
        if (err instanceof ApiFailure && err.offline) setStatus('offline')
        else {
          setStatus('error')
          setError(message(err))
        }
      },
    )
    return () => {
      alive = false
    }
  }, [group.id, month])

  const board: Board | undefined = cached?.board
  const fetchedAt = cached?.fetchedAt

  let note = ''
  if (status === 'loading') note = fetchedAt ? `Mise à jour… (classement de ${time(fetchedAt)})` : 'Chargement du classement…'
  else if (status === 'offline') note = fetchedAt ? `Hors ligne : classement de ${time(fetchedAt)}` : 'Hors ligne : classement indisponible pour l’instant.'
  else if (status === 'error') note = error
  else if (fetchedAt) note = `Mis à jour à ${time(fetchedAt)}`

  const loads = board?.loads ?? []
  const current = loads.find((l) => l.exerciseId === picked) ?? loads[0]
  const memberOf = (id: string) => board?.members.find((m) => m.id === id)

  return (
    <section className="section">
      <div className="section-head">
        <h2>Charges du mois</h2>
      </div>
      {note && <p className={status === 'error' ? 'form-note account-error' : 'form-note board-note'}>{note}</p>}
      {board && loads.length === 0 && (
        <p className="glass example-note">Pas encore de charge ce mois-ci. Fais une séance pour ouvrir le classement.</p>
      )}
      {current && (
        <>
          <Chips label="Machine" value={current.exerciseId} onChange={setPicked} options={loads.map((l) => ({ value: l.exerciseId, label: exercises.get(l.exerciseId).name }))} />
          <ol className="glass board">
            {current.rows.map((row, i) => {
              const m = memberOf(row.userId)
              const me = row.userId === account.userId
              const pseudo = m?.pseudo ?? 'Ancien membre'
              return (
                <li key={row.userId} className={me ? 'rank-row me' : 'rank-row'}>
                  <button type="button" onClick={() => setMember(row.userId)}>
                    <span className="rank">{i + 1}</span>
                    <span className="avatar">{Array.from(pseudo)[0]?.toUpperCase()}</span>
                    <span className="who">
                      {me ? 'Toi' : pseudo}
                      {m && <small>{CHAIN_LABEL[m.chain]}</small>}
                    </span>
                    <span className="score">{fr(row.value)} kg</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </>
      )}
      {member && <FriendSheet groupId={group.id} memberId={member} me={member === account.userId} onClose={() => setMember(null)} />}
    </section>
  )
}

function Groups({ account }: { account: Account }) {
  const groups = useCachedGroups()
  const [selected, setSelected] = useState<string | null>(readSelected)
  const [managing, setManaging] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const month = monthKey(localDay())

  useEffect(() => {
    fetchGroups().catch((err) => {
      if (!(err instanceof ApiFailure && err.offline)) setError(message(err))
    })
  }, [])

  const choose = (id: string) => {
    setSelected(id)
    writeSelected(id)
    setCopied(false)
  }

  if (groups === undefined) return <div className="page" aria-busy="true" />
  const current = groups.find((g) => g.id === selected) ?? groups[0] ?? null

  const leave = async () => {
    if (!current || leaving) return
    if (!window.confirm(`Quitter le groupe ${current.name} ? Tu pourras revenir avec son code.`)) return
    setLeaving(true)
    try {
      await leaveGroup(current.id)
    } catch (err) {
      setError(message(err))
    } finally {
      setLeaving(false)
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>Classement</h1>
        <p>{resetLine(month)}</p>
      </header>
      <p className="glass example-note">Pour l'instant, on se compare sur les charges, machine par machine. Le classement de régularité commence en décembre.</p>
      {error && (
        <p className="form-note account-error" role="alert">
          {error}
        </p>
      )}

      {current ? (
        <>
          <div className="group-bar">
            <Chips label="Groupe" value={current.id} onChange={choose} options={groups.map((g) => ({ value: g.id, label: g.name }))} />
            <button type="button" className="icon-btn" aria-label="Créer ou rejoindre un groupe" onClick={() => setManaging(true)}>
              <Plus size={19} />
            </button>
          </div>
          <div className="glass group-code">
            <span>
              Code du groupe
              <strong>{current.code}</strong>
            </span>
            <span className="group-members">
              {current.members} {current.members > 1 ? 'membres' : 'membre'}
            </span>
            <button type="button" className="btn-small" onClick={() => copyText(current.code, setCopied)}>
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>
          <LoadsBoard key={current.id} group={current} account={account} />
          <button type="button" className="btn-link group-leave" disabled={leaving} onClick={leave}>
            <LogOut size={15} aria-hidden /> Quitter ce groupe
          </button>
        </>
      ) : (
        <section className="glass card ranking-invite">
          <Trophy size={26} strokeWidth={1.6} aria-hidden />
          <div>
            <h2>Aucun groupe pour l'instant</h2>
            <p>Crée un groupe ou rejoins celui de tes potes avec leur code.</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => setManaging(true)}>
            Créer ou rejoindre un groupe
          </button>
        </section>
      )}

      {managing && (
        <GroupSheet
          onDone={(group, created) => {
            choose(group.id)
            // Groupe créé : la fenêtre reste ouverte pour montrer le code à partager.
            if (!created) setManaging(false)
          }}
          onClose={() => setManaging(false)}
        />
      )}
    </div>
  )
}

export function Ranking() {
  const account = useAccount()
  if (account === undefined) return <div className="page" aria-busy="true" />
  if (!account?.token) {
    return (
      <div className="page">
        <header className="page-head">
          <h1>Classement</h1>
        </header>
        <section className="glass card ranking-invite">
          <Trophy size={26} strokeWidth={1.6} aria-hidden />
          <div>
            <h2>{account ? 'Reconnecte-toi' : 'Le classement se joue entre potes'}</h2>
            <p>{account ? 'Ta connexion a expiré. Reconnecte-toi dans Profil avec ton code.' : 'Crée ton compte dans Profil, puis rejoins le groupe de tes potes avec leur code.'}</p>
          </div>
          <a className="btn-primary ranking-link" href="#profil">
            Aller dans Profil
          </a>
        </section>
      </div>
    )
  }
  return <Groups account={account} />
}
