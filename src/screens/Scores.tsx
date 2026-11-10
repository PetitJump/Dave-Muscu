import { ChartLine, Plus } from 'lucide-react'
import { useState } from 'react'
import { useBodyWeights, useExercises, useSessions, useSets, useTemplates } from '../data/hooks'
import { logBodyWeight } from '../data/repo'
import type { BodyWeight, SetEntry, WorkoutSession } from '../data/types'
import { addDays, daysBetween, localDay, monthKey, parseDay, shortDay, weekStart } from '../domain/dates'
import { attendanceGrid, bestLoadSeries, exercisesByFrequency, finished, sessionsInMonth, volumeByMuscle, weeklySessions, weeklyVolume } from '../domain/stats'
import '../styles/scores.css'
import { BarChart, Chips, Heatmap, LineChart, RankedBars, Sheet, Stepper, fr } from '../ui'

/** Écart arrondi au dixième, avec son signe. Nul : null. */
function signed(diff: number): string | null {
  const rounded = Math.round(diff * 10) / 10
  if (rounded === 0) return null
  return `${rounded > 0 ? '+' : '−'}${fr(Math.abs(rounded))}`
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** « 3 septembre », « 1er mars », avec l'année quand ce n'est pas celle en cours. */
function dateLabel(day: string): string {
  const date = parseDay(day)
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }
  if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric'
  const text = date.toLocaleDateString('fr-FR', options)
  return date.getDate() === 1 ? text.replace(/^1 /, '1er ') : text
}

/** Écart entre la dernière pesée et la plus ancienne des 12 semaines d'avant. */
function weightDelta(weights: BodyWeight[]): string | null {
  const latest = weights.at(-1)
  if (!latest) return null
  const from = addDays(latest.day, -7 * 12)
  const reference = weights.find((w) => w.day >= from)
  if (!reference || reference.id === latest.id) return null
  const days = daysBetween(reference.day, latest.day)
  const span = days < 7 ? plural(days, 'jour') : plural(Math.round(days / 7), 'semaine')
  const diff = signed(latest.kg - reference.kg)
  return diff ? `${diff} kg en ${span}` : `Stable sur ${span}`
}

/** Tuile de chiffre. Un écart qui n'est pas un progrès reste en gris. */
function Stat({ label, value, unit, delta, up = false }: { label: string; value: string; unit?: string; delta?: string | null; up?: boolean }) {
  return (
    <div className="glass tile">
      <p className="tile-label">{label}</p>
      <p className="tile-value">
        {value}
        {unit && <span className="tile-unit"> {unit}</span>}
      </p>
      {delta && <p className={up ? 'delta' : 'delta delta-flat'}>{delta}</p>}
    </div>
  )
}

function Tiles({
  sessions,
  sets,
  weights,
  first,
  onAddWeight,
}: {
  sessions: WorkoutSession[]
  sets: SetEntry[]
  weights: BodyWeight[]
  first: string
  onAddWeight: () => void
}) {
  const { get } = useExercises()
  const today = localDay()
  const total = finished(sessions).length
  const thisMonth = sessionsInMonth(sessions, monthKey(today))
  const [previous, current] = weeklyVolume(sets, get, 2, today)
  const volumeDelta = signed(current.value - previous.value)
  // Moyenne sur les semaines écoulées depuis la première séance, la semaine en cours comprise.
  const weeks = Math.min(12, Math.max(1, Math.floor(daysBetween(weekStart(first), weekStart(today)) / 7) + 1))
  const perWeek = weeklySessions(sessions, weeks, today).reduce((sum, n) => sum + n, 0) / weeks
  const latest = weights.at(-1)

  return (
    <div className="tiles">
      <Stat label="Séances au total" value={fr(total, 0)} delta={thisMonth > 0 ? `+${thisMonth} ce mois` : 'Aucune ce mois'} up={thisMonth > 0} />
      <Stat label="Volume cette semaine" value={fr(current.value)} unit="t" delta={volumeDelta && `${volumeDelta} t`} up={current.value > previous.value} />
      <Stat label="Séances par semaine" value={fr(perWeek)} delta={`sur ${plural(weeks, 'semaine')}`} />
      {latest ? (
        <Stat label="Poids de corps" value={fr(latest.kg)} unit="kg" delta={weightDelta(weights)} />
      ) : (
        <button type="button" className="glass tile tile-add" onClick={onAddWeight}>
          <span className="tile-label">Poids de corps</span>
          <span className="tile-add-action">
            <Plus size={17} aria-hidden /> Noter
          </span>
        </button>
      )}
    </div>
  )
}

function ChargeCard({ sets }: { sets: SetEntry[] }) {
  const { get } = useExercises()
  const [picked, setPicked] = useState<string | null>(null)
  const top = exercisesByFrequency(sets).slice(0, 6)

  if (top.length === 0) {
    return (
      <section className="glass card card-charge">
        <div className="card-head">
          <div>
            <h2>Charge max</h2>
          </div>
        </div>
        <p className="empty">Aucune série enregistrée.</p>
      </section>
    )
  }

  const current = picked !== null && top.includes(picked) ? picked : top[0]
  const name = get(current).name
  const data = bestLoadSeries(sets, current)
  const start = data[0]
  const end = data[data.length - 1]
  let subtitle = name
  if (data.length === 1) subtitle = `${name} : ${fr(end.value)} kg le ${end.label}`
  if (data.length >= 2) {
    const gain = signed(end.value - start.value)
    subtitle = gain ? `${name} : ${gain} kg depuis le ${start.label}` : `${name} : même charge depuis le ${start.label}`
  }

  return (
    <section className="glass card card-charge">
      <div className="card-head">
        <div>
          <h2>Charge max</h2>
          <p>{subtitle}</p>
        </div>
      </div>
      <Chips label="Exercice" value={current} onChange={setPicked} options={top.map((id) => ({ value: id, label: get(id).name }))} />
      {data.length >= 2 ? (
        <LineChart key={current} data={data} unit="kg" caption={`Charge max, ${name}`} height={220} />
      ) : (
        <p className="empty">Une seule séance sur cet exercice pour l'instant. Refais-le pour voir ta courbe.</p>
      )}
    </section>
  )
}

function VolumeCard({ sets }: { sets: SetEntry[] }) {
  const { get } = useExercises()
  const data = weeklyVolume(sets, get, 12)
  return (
    <section className="glass card card-volume">
      <div className="card-head">
        <div>
          <h2>Volume par semaine</h2>
          <p>En tonnes, 12 dernières semaines</p>
        </div>
      </div>
      {data.some((p) => p.value > 0) ? (
        <BarChart data={data} unit="t" caption="Volume par semaine" />
      ) : (
        <p className="empty">Aucune série ces 12 dernières semaines.</p>
      )}
    </section>
  )
}

function MusclesCard({ sets }: { sets: SetEntry[] }) {
  const { get } = useExercises()
  const data = volumeByMuscle(sets, get, weekStart(localDay()))
  return (
    <section className="glass card card-muscles">
      <div className="card-head">
        <div>
          <h2>Volume par muscle</h2>
          <p>Depuis lundi, en tonnes</p>
        </div>
      </div>
      {data.length > 0 ? <RankedBars data={data} unit="t" /> : <p className="empty">Rien depuis lundi pour l'instant.</p>}
    </section>
  )
}

function AttendanceCard({ sessions, sets }: { sessions: WorkoutSession[]; sets: SetEntry[] }) {
  const { get } = useExercises()
  const count = weeklySessions(sessions, 26).reduce((sum, n) => sum + n, 0)
  return (
    <section className="glass card card-heat">
      <div className="card-head">
        <div>
          <h2>Assiduité</h2>
          <p>{plural(count, 'séance')} en 26 semaines</p>
        </div>
      </div>
      <Heatmap weeks={attendanceGrid(sets, sessions, get, 26)} />
    </section>
  )
}

function WeightCard({ weights, onAdd }: { weights: BodyWeight[]; onAdd: () => void }) {
  const recent = weights.slice(-12)
  return (
    <section className="glass card card-weight">
      <div className="card-head">
        <div>
          <h2>Poids de corps</h2>
          <p>Visible par toi seul</p>
        </div>
        <button type="button" className="btn-small" onClick={onAdd}>
          Ajouter
        </button>
      </div>
      {recent.length >= 2 && <LineChart data={recent.map((w) => ({ label: shortDay(w.day), value: w.kg }))} unit="kg" caption="Poids de corps" height={170} />}
      {recent.length === 1 && (
        <p className="empty">
          {fr(recent[0].kg)} kg le {shortDay(recent[0].day)}. Note-le de nouveau dans quelques jours pour voir la courbe.
        </p>
      )}
      {recent.length === 0 && <p className="empty">Note ton poids de temps en temps pour suivre son évolution.</p>}
    </section>
  )
}

function WeightSheet({ weights, onClose }: { weights: BodyWeight[]; onClose: () => void }) {
  const [kg, setKg] = useState(() => weights.at(-1)?.kg ?? 70)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const today = localDay()
  const replaces = weights.some((w) => w.day === today)

  const save = async () => {
    if (saving || kg <= 0) return
    setSaving(true)
    setFailed(false)
    try {
      await logBodyWeight(kg)
      onClose()
    } catch {
      setFailed(true)
      setSaving(false)
    }
  }

  return (
    <Sheet title="Poids de corps" subtitle={replaces ? "Remplace la valeur notée aujourd'hui" : "Aujourd'hui, visible par toi seul"} onClose={onClose}>
      <div className="sheet-body">
        <Stepper label="Poids en kg" value={kg} step={0.1} onChange={setKg} />
        <button type="button" className="btn-primary" disabled={saving || kg <= 0} onClick={save}>
          Enregistrer
        </button>
        {failed && <p className="form-note">Enregistrement impossible. Réessaie.</p>}
      </div>
    </Sheet>
  )
}

/** À la place des graphiques tant qu'aucune séance n'est terminée. */
function Invite({ sessions }: { sessions: WorkoutSession[] }) {
  const templates = useTemplates()
  const running = sessions.some((s) => s.endedAt === null)

  let action = null
  if (running) {
    action = (
      <a className="btn-primary" href="#seance">
        Reprendre ta séance
      </a>
    )
  } else if (templates && templates.length > 0) {
    action = (
      <a className="btn-primary" href="#accueil">
        Commencer une séance
      </a>
    )
  } else if (templates) {
    action = (
      <>
        <a className="btn-primary" href="#modeles/nouveau">
          Créer ma première séance
        </a>
        <a className="btn-link" href="#classement">
          Copier la séance d'un pote
        </a>
      </>
    )
  }

  return (
    <section className="glass card scores-invite">
      <span className="scores-invite-icon" aria-hidden>
        <ChartLine size={26} strokeWidth={1.8} />
      </span>
      <h2>Pas encore de scores</h2>
      <p>Termine ta première séance pour voir ta charge max, ton volume et ton assiduité.</p>
      {action}
    </section>
  )
}

export function Scores() {
  const sessions = useSessions()
  const sets = useSets()
  const weights = useBodyWeights()
  const [adding, setAdding] = useState(false)

  if (!sessions || !sets || !weights) {
    return (
      <div className="page">
        <header className="page-head">
          <h1>Scores</h1>
        </header>
      </div>
    )
  }

  const first = finished(sessions).reduce<string | null>((min, s) => (min === null || s.day < min ? s.day : min), null)
  const openAdd = () => setAdding(true)

  return (
    <div className="page">
      <header className="page-head">
        <h1>Scores</h1>
        {first && <p>Depuis le {dateLabel(first)}</p>}
      </header>

      <div className="scores-grid">
        {first ? (
          <>
            <Tiles sessions={sessions} sets={sets} weights={weights} first={first} onAddWeight={openAdd} />
            <ChargeCard sets={sets} />
            <VolumeCard sets={sets} />
            <MusclesCard sets={sets} />
            <AttendanceCard sessions={sessions} sets={sets} />
          </>
        ) : (
          <Invite sessions={sessions} />
        )}
        <WeightCard weights={weights} onAdd={openAdd} />
      </div>

      {adding && <WeightSheet weights={weights} onClose={() => setAdding(false)} />}
    </div>
  )
}
