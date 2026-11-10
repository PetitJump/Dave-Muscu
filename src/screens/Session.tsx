import { Check, ChevronLeft, Dumbbell, Lightbulb, NotebookPen, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Go } from '../App'
import { ExercisePicker } from '../components/ExercisePicker'
import { stepFor, type Exercise } from '../data/catalog'
import { useActiveSession, useCustomExercises, useExercises, useSets } from '../data/hooks'
import { addExerciseToSession, cancelSession, deleteSet, finishSession, logSet } from '../data/repo'
import type { Effort, Equipment, SetEntry } from '../data/types'
import { advise, bestWeight, lastPerformance } from '../domain/advice'
import { relativeDay } from '../domain/dates'
import '../styles/session.css'
import { MachinePhoto, Segmented, Stepper, fr } from '../ui'

const EFFORTS: { value: Effort; label: string }[] = [
  { value: 'facile', label: 'Facile' },
  { value: 'moyen', label: 'Moyen' },
  { value: 'dur', label: 'Dur' },
]

const EFFORT_LABEL: Record<Effort, string> = { facile: 'Facile', moyen: 'Moyen', dur: 'Dur' }

/** Matériel où l'on parle de machine : appareils guidés, à disques, poulies, Smith. */
const MACHINES: Equipment[] = ['Machine', 'Disques', 'Poulie', 'Smith']

const kg = (n: number) => fr(n, 2)

/**
 * Résumé des séries à la charge max de la dernière fois, avec leurs vraies répétitions :
 * « 3 × 10 à 60 kg » si elles sont égales, sinon « 60 kg : 10, 9, 8 rép. ».
 */
function summarize(last: SetEntry[]): string {
  const top = Math.max(...last.map((s) => s.weight))
  const reps = last.filter((s) => s.weight === top).map((s) => s.reps)
  const load = top > 0 ? `${kg(top)} kg` : 'sans charge'
  if (reps.every((r) => r === reps[0])) return top > 0 ? `${reps.length} × ${reps[0]} à ${load}` : `${reps.length} × ${reps[0]} ${load}`
  return `${top > 0 ? load : 'Sans charge'} : ${reps.join(', ')} rép.`
}

function weightLabel(equipment: Equipment): string {
  if (equipment === 'Haltères') return 'Poids par haltère'
  if (equipment === 'Poids du corps') return 'Lest en kg'
  return 'Poids en kg'
}

function clockText(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const ss = String(total % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Chrono de la séance, calculé depuis l'heure de début : juste même après une mise en veille. */
function Clock({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return <time className="clock">{clockText(now - since)}</time>
}

/** Sur téléphone, la file est sous la carte : on remonte pour montrer l'exercice choisi. */
function scrollToTop() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
}

function ExerciseCard({
  sessionId,
  exercise,
  done,
  last,
  best,
  onWrite,
}: {
  sessionId: string
  exercise: Exercise
  /** Séries de cette séance pour cet exercice, triées par position. */
  done: SetEntry[]
  /** Séries de la dernière fois, triées par position. */
  last: SetEntry[]
  /** Meilleure charge hors de cette séance, -Infinity si jamais fait. */
  best: number
  /** Appelé avant chaque écriture, pour garder cet exercice au premier plan. */
  onWrite: () => void
}) {
  const step = stepFor(exercise.equipment)
  const start: SetEntry | undefined = done.at(-1) ?? last.at(0)
  const [weight, setWeight] = useState(start ? start.weight : exercise.equipment === 'Poids du corps' ? 0 : 20)
  const [reps, setReps] = useState(start ? start.reps : 10)
  const [effort, setEffort] = useState<Effort | null>(null)
  const [note, setNote] = useState('')
  const [noting, setNoting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [openSet, setOpenSet] = useState<string | null>(null)
  const advice = advise(last, step)
  const firstTime = MACHINES.includes(exercise.equipment) ? 'Première fois sur cette machine' : 'Première fois sur cet exercice'

  const validate = async () => {
    if (saving || reps < 1) return
    onWrite()
    setSaving(true)
    try {
      await logSet(sessionId, exercise.id, { weight, reps, effort, note })
      setEffort(null)
      setNote('')
      setNoting(false)
    } catch {
      window.alert("La série n'a pas été enregistrée. Réessaie.")
    } finally {
      setSaving(false)
    }
  }

  const remove = async (set: SetEntry, rank: number) => {
    if (!window.confirm(`Supprimer la série ${rank}, ${kg(set.weight)} kg × ${set.reps} ?`)) return
    onWrite()
    setOpenSet(null)
    try {
      await deleteSet(set.id)
    } catch {
      window.alert("La série n'a pas pu être supprimée. Réessaie.")
    }
  }

  return (
    <article className="glass focus-card">
      <div className="focus-media">
        <MachinePhoto machine={exercise} className="focus-photo" />
        <div className="focus-title">
          <span className="tag">{exercise.muscle}</span>
          <h2>{exercise.name}</h2>
          <p>{last.length > 0 ? `Dernière fois : ${summarize(last)}, ${relativeDay(last[0].day)}` : firstTime}</p>
        </div>
      </div>

      <div className="focus-body">
        {advice && (
          <button
            type="button"
            className="advice"
            onClick={() => {
              setWeight(advice.weight)
              setReps(advice.reps)
            }}
          >
            <Lightbulb size={17} aria-hidden />
            <span>
              <strong>Conseil : {advice.weight > 0 ? `${kg(advice.weight)} kg × ${advice.reps}` : `${advice.reps} répétitions`}</strong>
              <small>{advice.text}</small>
            </span>
            <em>Appliquer</em>
          </button>
        )}

        {done.length > 0 && (
          <ol className="sets">
            {done.map((set, i) => {
              const open = openSet === set.id
              return (
                <li key={set.id} className="set-item">
                  <button type="button" className="set-row" aria-expanded={open} onClick={() => setOpenSet(open ? null : set.id)}>
                    <span className="set-index">{i + 1}</span>
                    <span className="set-main">
                      {kg(set.weight)} kg × {set.reps}
                    </span>
                    {Number.isFinite(best) && set.weight > best && <span className="tag tag-accent">Record</span>}
                    <span className="set-effort">{set.effort ? EFFORT_LABEL[set.effort] : ''}</span>
                    <Check size={16} aria-hidden />
                    {set.note && <span className="set-note">{set.note}</span>}
                  </button>
                  {open && (
                    <div className="set-tools">
                      <button type="button" className="btn-small" onClick={() => remove(set, i + 1)}>
                        <Trash2 size={14} aria-hidden /> Supprimer
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        )}

        <form
          className="set-editor"
          onSubmit={(e) => {
            e.preventDefault()
            void validate()
          }}
        >
          <p className="editor-title">Série {done.length + 1}</p>
          <div className="steppers">
            <Stepper label={weightLabel(exercise.equipment)} value={weight} step={step} onChange={setWeight} />
            <Stepper label="Répétitions" value={reps} step={1} onChange={setReps} />
          </div>
          {/* Effort facultatif : toucher de nouveau le choix l'enlève. */}
          <Segmented label="Effort ressenti" value={effort} onChange={(v) => setEffort((current) => (current === v ? null : v))} options={EFFORTS} />

          {noting ? (
            <input
              className="note-input"
              aria-label="Note"
              placeholder="Réglage, douleur, sensations"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
          ) : (
            <button type="button" className="note-add" onClick={() => setNoting(true)}>
              <NotebookPen size={15} aria-hidden /> Ajouter une note
            </button>
          )}

          <button type="submit" className="btn-primary" disabled={saving || reps < 1}>
            Valider la série
          </button>
        </form>
      </div>
    </article>
  )
}

export function Session({ go }: { go: Go }) {
  const session = useActiveSession()
  const sets = useSets()
  // Attendre les exercices perso : sinon un exercice perso s'affiche un instant comme supprimé,
  // et la carte démarre ses compteurs avec le mauvais matériel.
  const custom = useCustomExercises()
  const { get } = useExercises()
  /** Exercice touché par l'utilisateur. Nul : on suit le choix par défaut. */
  const [chosen, setChosen] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  /** Séance en train de se terminer ou d'être abandonnée : on n'affiche pas l'état vide entre-temps. */
  const [leaving, setLeaving] = useState(false)

  if (session === undefined || sets === undefined || custom === undefined || (session === null && leaving)) {
    return <div className="page session" aria-busy="true" />
  }

  if (session === null) {
    return (
      <div className="page session">
        <section className="glass card session-empty">
          <Dumbbell size={30} strokeWidth={1.6} aria-hidden />
          <div>
            <h2>Aucune séance en cours</h2>
            <p>Lance une séance depuis l'accueil.</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => go('accueil')}>
            Retour à l'accueil
          </button>
        </section>
      </div>
    )
  }

  const ids = [...new Set(session.exerciseIds)]
  const mine = sets.filter((s) => s.sessionId === session.id)
  const countOf = (id: string) => mine.filter((s) => s.exerciseId === id).length
  // Par défaut : le premier exercice sans série dans cette séance, sinon le dernier.
  const currentId = chosen && ids.includes(chosen) ? chosen : (ids.find((id) => countOf(id) === 0) ?? ids.at(-1))
  const current = currentId ? get(currentId) : null

  const choose = (id: string) => {
    setChosen(id)
    scrollToTop()
  }

  const add = async (id: string) => {
    setPicking(false)
    try {
      await addExerciseToSession(session.id, id)
      choose(id)
    } catch {
      window.alert("L'exercice n'a pas pu être ajouté. Réessaie.")
    }
  }

  const finish = async () => {
    if (leaving) return
    if (mine.length === 0 && !window.confirm('Aucune série notée : la séance ne sera pas gardée. Terminer quand même ?')) return
    setLeaving(true)
    try {
      const result = await finishSession(session.id)
      if (result === 'saved') go('bilan', session.id)
      else go('accueil')
    } catch {
      setLeaving(false)
      window.alert("La séance n'a pas pu être terminée. Réessaie.")
    }
  }

  const abandon = async () => {
    if (leaving) return
    const lost = mine.length === 0 ? '' : mine.length === 1 ? ' La série notée sera effacée.' : ` Les ${mine.length} séries notées seront effacées.`
    if (!window.confirm(`Abandonner la séance ?${lost}`)) return
    setLeaving(true)
    try {
      await cancelSession(session.id)
      go('accueil')
    } catch {
      setLeaving(false)
      window.alert("La séance n'a pas pu être abandonnée. Réessaie.")
    }
  }

  const cancelButton = (
    <button type="button" className="btn-link session-cancel" onClick={abandon} disabled={leaving}>
      Abandonner la séance
    </button>
  )

  return (
    <div className="page session">
      <header className="glass float session-head">
        <button type="button" className="icon-btn" aria-label="Retour à l'accueil" onClick={() => go('accueil')}>
          <ChevronLeft size={22} />
        </button>
        <div>
          <strong>{session.name}</strong>
          <Clock since={session.startedAt} />
        </div>
        <button type="button" className="btn-ghost" onClick={finish} disabled={leaving}>
          Terminer
        </button>
      </header>

      {current ? (
        <div className="session-grid">
          <ExerciseCard
            key={current.id}
            sessionId={session.id}
            exercise={current}
            done={mine.filter((s) => s.exerciseId === current.id).sort((a, b) => a.position - b.position)}
            last={lastPerformance(sets, current.id, session.id)}
            best={bestWeight(sets, current.id, session.id)}
            onWrite={() => setChosen(current.id)}
          />

          <aside className="session-side">
            <h2 className="side-title">
              Exercice {ids.indexOf(current.id) + 1} sur {ids.length}
            </h2>
            <ul className="glass queue">
              {ids.map((id) => {
                const exercise = get(id)
                const count = countOf(id)
                const last = count > 0 ? [] : lastPerformance(sets, id, session.id)
                return (
                  <li key={id}>
                    <button type="button" aria-current={id === current.id ? 'true' : undefined} onClick={() => choose(id)}>
                      <MachinePhoto machine={exercise} className="queue-photo" />
                      <span className="queue-main">
                        <strong>{exercise.name}</strong>
                        <small>
                          {count > 0 ? `${count} ${count > 1 ? 'séries faites' : 'série faite'}` : last.length > 0 ? summarize(last) : 'Première fois'}
                        </small>
                      </span>
                      {count > 0 && <Check size={16} aria-hidden />}
                    </button>
                  </li>
                )
              })}
            </ul>
            <button type="button" className="btn-outline" onClick={() => setPicking(true)}>
              <Plus size={17} aria-hidden /> Ajouter un exercice
            </button>
            {cancelButton}
          </aside>
        </div>
      ) : (
        <>
          <section className="glass card session-empty">
            <Dumbbell size={30} strokeWidth={1.6} aria-hidden />
            <div>
              <h2>Ajoute un premier exercice</h2>
              <p>Choisis une machine, puis note tes séries au fil de la séance.</p>
            </div>
            <button type="button" className="btn-primary" onClick={() => setPicking(true)}>
              Ajouter un exercice
            </button>
          </section>
          {cancelButton}
        </>
      )}

      {picking && <ExercisePicker exclude={ids} onClose={() => setPicking(false)} onPick={add} />}
    </div>
  )
}
