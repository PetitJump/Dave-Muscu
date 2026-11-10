import { ExternalLink, Eye, EyeOff, Search } from 'lucide-react'
import { useState } from 'react'
import { normalize } from '../components/ExercisePicker'
import { photoFor, type Exercise } from '../data/catalog'
import { useExercises, useSets } from '../data/hooks'
import { useCurrentProfile } from '../data/profile'
import { setHidden } from '../data/repo'
import { CHAIN_LABEL, MUSCLES, type Chain, type Muscle, type SetEntry } from '../data/types'
import { relativeDay } from '../domain/dates'
import { bestLoadSeries } from '../domain/stats'
import '../styles/machines.css'
import { Chips, LineChart, MachinePhoto, Segmented, Sheet, fr } from '../ui'

type MuscleFilter = 'Tous' | Muscle

const CHAINS: { value: Chain; label: string }[] = [
  { value: 'basic-fit', label: CHAIN_LABEL['basic-fit'] },
  { value: 'fitness-park', label: CHAIN_LABEL['fitness-park'] },
]

const MUSCLE_OPTIONS: { value: MuscleFilter; label: string }[] = [{ value: 'Tous', label: 'Tous' }, ...MUSCLES.map((m) => ({ value: m, label: m }))]

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Meilleure série : la plus lourde, puis le plus de répétitions, puis la première réussie. */
function bestSet(sets: SetEntry[]): SetEntry | null {
  let best: SetEntry | null = null
  for (const s of sets) {
    if (!best || s.weight > best.weight || (s.weight === best.weight && (s.reps > best.reps || (s.reps === best.reps && s.doneAt < best.doneAt)))) {
      best = s
    }
  }
  return best
}

const formatSet = (s: SetEntry) => (s.weight > 0 ? `${fr(s.weight)} kg × ${s.reps}` : `${s.reps} rép.`)

function MachineSheet({ exercise, chain, hidden, onClose }: { exercise: Exercise; chain: Chain; hidden: boolean; onClose: () => void }) {
  const sets = useSets()
  const [saving, setSaving] = useState(false)
  const mine = sets?.filter((s) => s.exerciseId === exercise.id) ?? []
  const best = bestSet(mine)
  const sessionCount = new Set(mine.map((s) => s.sessionId)).size
  const series = sets ? bestLoadSeries(sets, exercise.id) : []
  const photo = photoFor(exercise, chain)
  const where = exercise.custom
    ? 'Exercice perso'
    : `Chez ${exercise.chains.map((c) => CHAIN_LABEL[c]).join(' et ')}${exercise.chains.length === 1 ? ' seulement' : ''}`

  const toggle = async () => {
    setSaving(true)
    try {
      await setHidden(exercise.id, !hidden)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet title={exercise.name} subtitle={where} onClose={onClose}>
      <div className="machine-detail">
        <MachinePhoto machine={exercise} chain={chain} className="detail-photo" />

        <dl className="detail-facts">
          <div>
            <dt>Muscle</dt>
            <dd>{exercise.muscle}</dd>
          </div>
          <div>
            <dt>Matériel</dt>
            <dd>{exercise.equipment}</dd>
          </div>
          {sets && (
            <>
              <div>
                <dt>Ton record</dt>
                <dd>
                  {best ? formatSet(best) : 'Pas encore'}
                  {best && <small>{capitalize(relativeDay(best.day))}</small>}
                </dd>
              </div>
              <div>
                <dt>Séances</dt>
                <dd>{sessionCount > 0 ? sessionCount : 'Aucune'}</dd>
              </div>
            </>
          )}
        </dl>

        {series.length >= 2 && (
          <div className="detail-chart">
            <h3>Charge max par séance</h3>
            <LineChart data={series} unit="kg" caption={`Charge max, ${exercise.name}`} height={160} />
          </div>
        )}

        <button type="button" className="btn-ghost btn-wide" disabled={saving} onClick={toggle}>
          {hidden ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
          {hidden ? 'Réafficher' : 'Masquer de mes listes'}
        </button>
        <p className="form-note">{hidden ? "Elle n'apparaît plus dans le choix des exercices." : 'Masquée, elle sort du choix des exercices.'}</p>

        {photo && (
          <a className="detail-credit" href={photo.page} target="_blank" rel="noopener noreferrer">
            Photo : {photo.credit}
            <ExternalLink size={12} aria-hidden />
            <span className="sr-only">, nouvel onglet</span>
          </a>
        )}
      </div>
    </Sheet>
  )
}

export function Machines() {
  const profile = useCurrentProfile()
  const { all, get } = useExercises()
  const [chain, setChain] = useState<Chain>(profile.chain)
  const [muscle, setMuscle] = useState<MuscleFilter>('Tous')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const needle = normalize(query.trim())
  const hidden = new Set(profile.hidden)

  // Exercices perso : toujours là, quelle que soit la salle affichée.
  const inChain = all.filter((e) => e.custom || e.chains.includes(chain))
  const hiddenCount = inChain.filter((e) => hidden.has(e.id)).length
  const matches = inChain.filter((e) => (muscle === 'Tous' || e.muscle === muscle) && (!needle || normalize(e.name).includes(needle)))
  const shown = [...matches.filter((e) => !hidden.has(e.id)), ...matches.filter((e) => hidden.has(e.id))]
  const opened = openId ? get(openId) : null

  return (
    <div className="page">
      <header className="page-head">
        <h1>Machines</h1>
        <p>
          {inChain.length - hiddenCount} chez {CHAIN_LABEL[chain]}
          {hiddenCount > 0 && `, ${hiddenCount} masquée${hiddenCount > 1 ? 's' : ''}`}
        </p>
      </header>

      <div className="filters">
        <Segmented label="Salle" value={chain} onChange={setChain} options={CHAINS} />
        <label className="glass search">
          <Search size={17} aria-hidden />
          <input type="search" placeholder="Chercher une machine" aria-label="Chercher une machine" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <Chips label="Muscle" value={muscle} onChange={setMuscle} options={MUSCLE_OPTIONS} />

      <div className="machine-grid">
        {shown.map((e) => {
          const isHidden = hidden.has(e.id)
          return (
            <button key={e.id} type="button" className={isHidden ? 'glass machine machine-card is-hidden' : 'glass machine machine-card'} onClick={() => setOpenId(e.id)}>
              <div className="machine-media">
                <MachinePhoto machine={e} chain={chain} className="machine-photo" />
                {(e.custom || isHidden) && (
                  <span className="machine-tags">
                    {e.custom && <span className="tag tag-accent">Perso</span>}
                    {isHidden && <span className="tag">Masquée</span>}
                  </span>
                )}
              </div>
              <div>
                <strong>{e.name}</strong>
                <small>
                  {e.muscle}, {e.equipment.toLowerCase()}
                </small>
              </div>
            </button>
          )
        })}
      </div>
      {shown.length === 0 && (
        <p className="empty">{needle ? 'Aucune machine trouvée. Tu peux la créer en exercice perso dans une séance.' : 'Aucune machine trouvée.'}</p>
      )}

      {opened && <MachineSheet exercise={opened} chain={chain} hidden={hidden.has(opened.id)} onClose={() => setOpenId(null)} />}
    </div>
  )
}
