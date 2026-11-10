import { Check, Copy, CopyPlus, Plus } from 'lucide-react'
import { useState } from 'react'
import { useExercises } from '../data/hooks'
import { createTemplate } from '../data/repo'
import { CHAIN_LABEL } from '../data/types'
import { localDay, monthKey, monthLabel } from '../domain/dates'
import { boardLoads, boardProgress, boardSessions, friendById, friendTemplates, groups, loadExercises, records, type Row } from '../mock'
import '../styles/ranking.css'
import { Chips, Segmented, Sheet, fr } from '../ui'

// Le classement réel arrivera avec les comptes et le serveur : en attendant, données d'exemple.

type Tab = 'seances' | 'progression' | 'charges'

function Board({ rows, format, onPick }: { rows: Row[]; format: (v: number) => string; onPick: (id: string) => void }) {
  return (
    <ol className="glass board">
      {rows.map((row, i) => {
        const friend = friendById(row.id)
        return (
          <li key={row.id} className={friend.me ? 'rank-row me' : 'rank-row'}>
            <button type="button" onClick={() => onPick(row.id)}>
              <span className="rank">{i + 1}</span>
              <span className="avatar">{friend.pseudo[0]}</span>
              <span className="who">
                {friend.me ? 'Toi' : friend.pseudo}
                <small>{CHAIN_LABEL[friend.chain]}</small>
              </span>
              <span className="score">{format(row.value)}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function GroupSheet({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'rejoindre' | 'creer'>('rejoindre')
  const [created, setCreated] = useState(false)

  return (
    <Sheet title="Groupes" subtitle="Un code suffit pour entrer dans un groupe" onClose={onClose}>
      <div className="sheet-body">
        <Segmented
          label="Action"
          value={mode}
          onChange={(next) => {
            setMode(next)
            setCreated(false)
          }}
          options={[
            { value: 'rejoindre', label: 'Rejoindre' },
            { value: 'creer', label: 'Créer' },
          ]}
        />
        {mode === 'rejoindre' && (
          <label className="form-row">
            <span>Code du groupe</span>
            <input className="field field-code" placeholder="XXXX-XXXX" autoCapitalize="characters" />
          </label>
        )}
        {mode === 'creer' && !created && (
          <label className="form-row">
            <span>Nom du groupe</span>
            <input className="field" placeholder="Les potes de la salle" />
          </label>
        )}
        {mode === 'creer' && created && (
          <div className="form-row">
            <span>Partage ce code à tes potes</span>
            <div className="code-big">W3RK-8MDA</div>
          </div>
        )}
        <button type="button" className="btn-primary" onClick={() => (mode === 'creer' && !created ? setCreated(true) : onClose())}>
          {mode === 'rejoindre' ? 'Rejoindre le groupe' : created ? 'Terminé' : 'Créer le groupe'}
        </button>
        <p className="form-note">Exemple : les groupes fonctionneront avec les comptes.</p>
      </div>
    </Sheet>
  )
}

/** Profil d'un pote : ses records, et ses séances qu'on peut copier dans les siennes. */
function FriendSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const exercises = useExercises()
  const friend = friendById(id)
  const [copied, setCopied] = useState<string[]>([])
  const [copying, setCopying] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const templates = friendTemplates[id] ?? []

  return (
    <Sheet
      title={friend.me ? 'Ton profil' : friend.pseudo}
      subtitle={CHAIN_LABEL[friend.chain]}
      icon={<span className="avatar">{friend.pseudo[0]}</span>}
      onClose={onClose}
      tall
    >
      <div className="friend-scroll">
        <h3 className="friend-title">Records</h3>
        <ul className="records">
          {(records[id] ?? []).map((r) => (
            <li key={r.machine}>
              <span>
                <strong>{exercises.get(r.machine).name}</strong>
                <small>{r.date}</small>
              </span>
              <span className="score">
                {fr(r.weight)} kg <small>× {r.reps}</small>
              </span>
            </li>
          ))}
        </ul>

        {!friend.me && (
          <>
            <h3 className="friend-title">Ses séances</h3>
            {templates.length === 0 && <p className="form-note">Aucune séance créée pour l'instant.</p>}
            <ul className="friend-templates">
              {templates.map((t) => {
                const done = copied.includes(t.name)
                const names = t.exerciseIds.map((e) => exercises.get(e).name)
                return (
                  <li key={t.name}>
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
                        // Bouton bloqué pendant l'écriture : un double appui ne crée pas deux copies.
                        if (copying !== null) return
                        setCopying(t.name)
                        setFailed(false)
                        try {
                          await createTemplate(t.name, t.exerciseIds)
                          setCopied((list) => [...list, t.name])
                        } catch {
                          setFailed(true)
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
            {failed && (
              <p className="form-note" role="alert">
                La copie a échoué. Réessaie.
              </p>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}

/** « Novembre 2026, remise à zéro le 1er décembre », pour le mois en cours. */
function resetLine(): string {
  const month = monthKey(localDay())
  const [year, index] = month.split('-').map(Number)
  const next = new Date(year, index, 1).toLocaleDateString('fr-FR', { month: 'long' })
  const label = monthLabel(month)
  return `${label[0].toUpperCase()}${label.slice(1)}, remise à zéro le 1er ${next}`
}

export function Ranking() {
  const exercises = useExercises()
  const [group, setGroup] = useState(groups[0].id)
  const [tab, setTab] = useState<Tab>('seances')
  const [exercise, setExercise] = useState(loadExercises[0])
  const [member, setMember] = useState<string | null>(null)
  const [managing, setManaging] = useState(false)
  const current = groups.find((g) => g.id === group) ?? groups[0]

  return (
    <div className="page">
      <header className="page-head">
        <h1>Classement</h1>
        <p>{resetLine()}</p>
      </header>

      <p className="glass example-note">Exemple : le vrai classement arrive avec les comptes. Touche un pote pour voir ses séances.</p>

      <div className="group-bar">
        <Chips label="Groupe" value={group} onChange={setGroup} options={groups.map((g) => ({ value: g.id, label: g.name }))} />
        <button type="button" className="icon-btn" aria-label="Créer ou rejoindre un groupe" onClick={() => setManaging(true)}>
          <Plus size={19} />
        </button>
      </div>

      <div className="glass group-code">
        <span>
          Code du groupe
          <strong>{current.code}</strong>
        </span>
        <span className="group-members">{current.members} membres</span>
        <button type="button" className="icon-btn" aria-label="Copier le code">
          <Copy size={17} />
        </button>
      </div>

      <div className="board-tabs">
        <Segmented
          label="Classement"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'seances', label: 'Séances' },
            { value: 'progression', label: 'Progression' },
            { value: 'charges', label: 'Charges' },
          ]}
        />
      </div>

      <div className="boards">
        <section className={tab === 'seances' ? 'board-col is-active' : 'board-col'}>
          <h2 className="board-title">Séances du mois</h2>
          <Board rows={boardSessions} format={(v) => fr(v)} onPick={setMember} />
        </section>
        <section className={tab === 'progression' ? 'board-col is-active' : 'board-col'}>
          <h2 className="board-title">Progression du mois</h2>
          <Board rows={boardProgress} format={(v) => `+${fr(v)} %`} onPick={setMember} />
        </section>
        <section className={tab === 'charges' ? 'board-col is-active' : 'board-col'}>
          <h2 className="board-title">Charges brutes</h2>
          <Chips label="Exercice" value={exercise} onChange={setExercise} options={loadExercises.map((id) => ({ value: id, label: exercises.get(id).name }))} />
          <Board rows={boardLoads[exercise]} format={(v) => `${fr(v)} kg`} onPick={setMember} />
        </section>
      </div>

      {member && <FriendSheet id={member} onClose={() => setMember(null)} />}
      {managing && <GroupSheet onClose={() => setManaging(false)} />}
    </div>
  )
}
