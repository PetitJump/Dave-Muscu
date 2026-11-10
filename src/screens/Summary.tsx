import { Check, Dumbbell } from 'lucide-react'
import type { Go } from '../App'
import { useCustomExercises, useExercises, useSessions, useSets } from '../data/hooks'
import { formatDuration, localDay, longDay, monthKey, monthLabel } from '../domain/dates'
import { compareWithLast, finished, recordsBeaten, sessionTotals, sessionsInMonth } from '../domain/stats'
import '../styles/session.css'
import { MachinePhoto, Tile, fr } from '../ui'

const kg = (n: number) => fr(n, 2)

/** Durée pour une tuile : « 52 min », ou « 1 h 05 » au-delà d'une heure. */
function durationTile(ms: number): { value: string; unit?: string } {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  if (minutes < 60) return { value: String(minutes), unit: 'min' }
  return { value: `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}` }
}

export function Summary({ go, sessionId }: { go: Go; sessionId: string | null }) {
  const sessions = useSessions()
  const sets = useSets()
  // Attendre les exercices perso : leurs noms et le volume des haltères en dépendent.
  const custom = useCustomExercises()
  const { get } = useExercises()

  if (sessions === undefined || sets === undefined || custom === undefined) return <div className="page summary" aria-busy="true" />

  const done = finished(sessions)
  const session = sessionId ? done.find((s) => s.id === sessionId) : done[0]
  const running = sessionId !== null && sessions.some((s) => s.id === sessionId && s.endedAt === null)

  if (!session && running) {
    return (
      <div className="page summary">
        <section className="glass card session-empty">
          <Dumbbell size={30} strokeWidth={1.6} aria-hidden />
          <div>
            <h2>Séance en cours</h2>
            <p>Le bilan s'affiche quand tu la termines.</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => go('seance')}>
            Reprendre la séance
          </button>
          <button type="button" className="btn-link" onClick={() => go('accueil')}>
            Retour à l'accueil
          </button>
        </section>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="page summary">
        <section className="glass card session-empty">
          <Dumbbell size={30} strokeWidth={1.6} aria-hidden />
          <div>
            <h2>{done.length === 0 ? 'Aucune séance terminée' : 'Séance introuvable'}</h2>
            <p>{done.length === 0 ? "Ton bilan s'affiche ici à la fin de ta première séance." : 'Elle a peut-être été supprimée.'}</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => go('accueil')}>
            Retour à l'accueil
          </button>
        </section>
      </div>
    )
  }

  const today = localDay()
  const totals = sessionTotals(session, sets, get)
  const month = monthKey(session.day)
  const records = recordsBeaten(session.id, sets)
  const comparisons = compareWithLast(session.id, sets)
  const allFirst = comparisons.length > 0 && comparisons.every((c) => c.kind === 'new')
  const noRecord = allFirst ? 'Première fois sur ces exercices : pas encore de record à battre' : 'Aucun record battu cette fois'

  return (
    <div className="page summary">
      <header className="summary-head">
        <span className="done-badge" aria-hidden>
          <Check size={32} strokeWidth={2.4} />
        </span>
        <h1>Séance terminée</h1>
        <p>
          {session.name}, {formatDuration(totals.durationMs)}
        </p>
        {session.day !== today && <p className="summary-day">{longDay(session.day)}</p>}
      </header>

      <div className="tiles">
        <Tile label="Séries" value={String(totals.sets)} />
        <Tile label="Volume" value={fr(totals.volume / 1000, totals.volume < 1000 ? 2 : 1)} unit="t" />
        <Tile label="Durée" {...durationTile(totals.durationMs)} />
        <Tile label={month === monthKey(today) ? 'Séances ce mois' : `Séances en ${monthLabel(month)}`} value={String(sessionsInMonth(sessions, month))} />
      </div>

      <section className="glass card">
        <div className="card-head">
          <div>
            <h2>Records battus</h2>
            <p>{records.length > 0 ? 'Par rapport à tes meilleures charges' : noRecord}</p>
          </div>
        </div>
        {records.length > 0 && (
          <ul className="wins">
            {records.map((r) => (
              <li key={r.exerciseId}>
                <span>
                  <strong>{get(r.exerciseId).name}</strong>
                  <small>Avant : {kg(r.before)} kg</small>
                </span>
                <span className="score">
                  {kg(r.weight)} kg <small>× {r.reps}</small>
                </span>
                <span className="tag tag-accent">Record</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {comparisons.length > 0 && (
        <section className="glass card">
          <div className="card-head">
            <div>
              <h2>Par rapport à la dernière fois</h2>
              <p>Meilleure série de chaque exercice</p>
            </div>
          </div>
          <ul className="compare">
            {comparisons.map((c) => {
              const exercise = get(c.exerciseId)
              return (
                <li key={c.exerciseId}>
                  <MachinePhoto machine={exercise} className="queue-photo" />
                  <span>{exercise.name}</span>
                  <span className={c.kind === 'up' ? 'compare-up' : 'compare-same'}>{c.text}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <button type="button" className="btn-primary" onClick={() => go('accueil')}>
        Retour à l'accueil
      </button>
    </div>
  )
}
