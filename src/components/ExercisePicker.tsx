import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { useExercises } from '../data/hooks'
import { useCurrentProfile } from '../data/profile'
import { createCustomExercise } from '../data/repo'
import { CHAIN_LABEL, EQUIPMENTS, MUSCLES, type Equipment, type Muscle } from '../data/types'
import { Chips, MachinePhoto, Sheet } from '../ui'
import './exercise-picker.css'

/** Comparaison sans accents ni majuscules : « elevation » trouve « Élévations ». */
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

type MuscleFilter = 'Tous' | Muscle

function CustomForm({ onCreated, onCancel }: { onCreated: (id: string) => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [muscle, setMuscle] = useState<Muscle>('Pectoraux')
  const [equipment, setEquipment] = useState<Equipment>('Machine')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const valid = name.trim().length >= 2

  return (
    <form
      className="picker-form"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!valid || saving) return
        setSaving(true)
        setError('')
        try {
          const created = await createCustomExercise(name, muscle, equipment)
          onCreated(created.id)
        } catch {
          setError("L'exercice n'a pas pu être créé. Réessaie.")
          setSaving(false)
        }
      }}
    >
      <label className="form-row">
        <span>Nom de l'exercice</span>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tirage poitrine prise serrée" maxLength={60} autoFocus />
      </label>
      <div className="form-row">
        <span>Muscle</span>
        <Chips label="Muscle" value={muscle} onChange={setMuscle} options={MUSCLES.map((m) => ({ value: m, label: m }))} />
      </div>
      <div className="form-row">
        <span>Matériel</span>
        <Chips label="Matériel" value={equipment} onChange={setEquipment} options={EQUIPMENTS.map((m) => ({ value: m, label: m }))} />
      </div>
      <button type="submit" className="btn-primary" disabled={!valid || saving}>
        Créer et ajouter
      </button>
      {error && (
        <p className="form-note" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="btn-link" onClick={onCancel}>
        Retour à la liste
      </button>
    </form>
  )
}

/**
 * Fenêtre de choix d'un exercice : catalogue de la salle (sans les machines masquées)
 * et exercices perso, avec recherche, filtre par muscle et création d'un exercice perso.
 */
export function ExercisePicker({
  title = 'Ajouter un exercice',
  exclude = [],
  onPick,
  onClose,
}: {
  title?: string
  exclude?: string[]
  onPick: (exerciseId: string) => void
  onClose: () => void
}) {
  const profile = useCurrentProfile()
  const { all } = useExercises()
  const [muscle, setMuscle] = useState<MuscleFilter>('Tous')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const needle = normalize(query.trim())

  const shown = all.filter(
    (e) =>
      (e.custom || e.chains.includes(profile.chain)) &&
      !profile.hidden.includes(e.id) &&
      !exclude.includes(e.id) &&
      (muscle === 'Tous' || e.muscle === muscle) &&
      (!needle || normalize(e.name).includes(needle)),
  )

  if (creating) {
    return (
      <Sheet title="Nouvel exercice" subtitle="Il s'ajoute à ta liste d'exercices" onClose={onClose}>
        <CustomForm onCreated={onPick} onCancel={() => setCreating(false)} />
      </Sheet>
    )
  }

  return (
    <Sheet title={title} subtitle={`Machines ${CHAIN_LABEL[profile.chain]} et exercices perso`} onClose={onClose} tall>
      <label className="search">
        <Search size={17} aria-hidden />
        <input type="search" placeholder="Chercher un exercice" aria-label="Chercher un exercice" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <Chips<MuscleFilter>
        label="Muscle"
        value={muscle}
        onChange={setMuscle}
        options={[{ value: 'Tous', label: 'Tous' }, ...MUSCLES.map((m) => ({ value: m, label: m }))]}
      />
      <ul className="pick-list">
        {shown.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => onPick(e.id)}>
              <MachinePhoto machine={e} className="queue-photo" />
              <span className="queue-main">
                <strong>{e.name}</strong>
                <small>
                  {e.muscle}, {e.equipment.toLowerCase()}
                  {e.custom ? ', perso' : ''}
                </small>
              </span>
              <Plus size={18} aria-hidden />
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="empty">Aucun exercice trouvé.</li>}
        <li>
          <button type="button" className="picker-create" onClick={() => setCreating(true)}>
            <span className="picker-create-icon" aria-hidden>
              <Plus size={18} />
            </span>
            <span className="queue-main">
              <strong>Créer un exercice</strong>
              <small>Absent de la liste ? Ajoute le tien</small>
            </span>
          </button>
        </li>
      </ul>
    </Sheet>
  )
}
