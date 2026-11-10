import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Play, Plus, Trophy, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Go } from '../App'
import { ExercisePicker } from '../components/ExercisePicker'
import type { Exercise } from '../data/catalog'
import { useActiveSession, useExercises, useTemplates } from '../data/hooks'
import { addExerciseToSession, createTemplate, deleteTemplate, startSession, updateTemplate } from '../data/repo'
import type { Template } from '../data/types'
import '../styles/templates.css'
import { MachinePhoto } from '../ui'

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i])

interface Draft {
  name: string
  ids: string[]
}

/** Brouillon gardé le temps de la visite : quitter l'éditeur par la barre du bas ne perd rien. */
function readDraft(key: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const draft = JSON.parse(raw) as Partial<Draft>
    if (typeof draft.name === 'string' && Array.isArray(draft.ids) && draft.ids.every((id) => typeof id === 'string')) {
      return { name: draft.name, ids: draft.ids }
    }
  } catch {
    // Stockage indisponible (navigation privée) : pas de brouillon.
  }
  return null
}

function writeDraft(key: string, draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft))
    else sessionStorage.removeItem(key)
  } catch {
    // Stockage indisponible : le brouillon n'est simplement pas gardé.
  }
}

/** Les muscles les plus présents dans la séance, trois au plus. */
function mainMuscles(ids: string[], get: (id: string) => Exercise): string[] {
  const count = new Map<string, number>()
  for (const id of ids) {
    const muscle = get(id).muscle
    count.set(muscle, (count.get(muscle) ?? 0) + 1)
  }
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([muscle]) => muscle)
}

function Head({ title, subtitle, back, onBack }: { title: string; subtitle: string; back: string; onBack: () => void }) {
  return (
    <header className="page-head tpl-head">
      <button type="button" className="icon-btn" aria-label={back} onClick={onBack}>
        <ChevronLeft size={22} />
      </button>
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </header>
  )
}

function List({ go, templates }: { go: Go; templates: Template[] }) {
  const { get } = useExercises()

  return (
    <div className="page tpl-page">
      <Head
        title="Mes séances"
        subtitle={templates.length === 0 ? 'Tes exercices, dans ton ordre' : plural(templates.length, 'séance', 'séances')}
        back="Retour à l'accueil"
        onBack={() => go('accueil')}
      />

      {templates.length === 0 ? (
        <section className="glass card">
          <div>
            <h2>Aucune séance pour l'instant</h2>
            <p>Crée ta première séance, ou copie celle d'un pote depuis le Classement.</p>
          </div>
          <button type="button" className="btn-ghost btn-wide" onClick={() => go('classement')}>
            <Trophy size={16} aria-hidden /> Voir le classement
          </button>
        </section>
      ) : (
        <ul className="glass queue tpl-list">
          {templates.map((t) => {
            const muscles = mainMuscles(t.exerciseIds, get)
            return (
              <li key={t.id}>
                <button type="button" onClick={() => go('modeles', t.id)}>
                  <MachinePhoto machine={get(t.exerciseIds[0] ?? '')} className="queue-photo" />
                  <span className="queue-main">
                    <strong>{t.name}</strong>
                    <small>
                      {plural(t.exerciseIds.length, 'exercice', 'exercices')}
                      {muscles.length > 0 ? `, ${muscles.join(', ')}` : ''}
                    </small>
                  </span>
                  <ChevronRight size={18} className="tpl-chevron" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <button type="button" className="btn-primary" onClick={() => go('modeles', 'nouveau')}>
        Nouvelle séance
      </button>
    </div>
  )
}

function Missing({ go }: { go: Go }) {
  return (
    <div className="page tpl-page">
      <Head title="Séance introuvable" subtitle="Elle a peut-être été supprimée." back="Retour à mes séances" onBack={() => go('modeles')} />
      <button type="button" className="btn-primary" onClick={() => go('modeles')}>
        Retour à mes séances
      </button>
    </div>
  )
}

/** Création (template nul) ou modification d'une séance. Rien n'est enregistré avant Enregistrer. */
function Editor({ go, template }: { go: Go; template: Template | null }) {
  const { get } = useExercises()
  const active = useActiveSession()
  const draftKey = `dave-muscu:brouillon:${template?.id ?? 'nouveau'}`
  const [restored] = useState(() => readDraft(draftKey))
  const [name, setName] = useState(restored?.name ?? template?.name ?? '')
  const [ids, setIds] = useState<string[]>(restored?.ids ?? template?.exerciseIds ?? [])
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const dirty = template ? name.trim() !== template.name || !sameList(ids, template.exerciseIds) : name.trim() !== '' || ids.length > 0
  const resuming = !!template && active?.templateId === template.id

  useEffect(() => {
    writeDraft(draftKey, dirty ? { name, ids } : null)
  }, [draftKey, dirty, name, ids])

  const leave = () => {
    if (dirty && !window.confirm('Quitter sans enregistrer ? Tes changements seront perdus.')) return
    writeDraft(draftKey, null)
    go('modeles')
  }

  const move = (index: number, dir: -1 | 1) =>
    setIds((list) => {
      const target = index + dir
      if (target < 0 || target >= list.length) return list
      const next = [...list]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })

  /** Vérifie puis enregistre. Rend la séance enregistrée, ou null s'il manque quelque chose. */
  const persist = async (): Promise<Template | null> => {
    const clean = name.trim()
    if (!clean) {
      setError('Donne un nom à ta séance.')
      return null
    }
    if (ids.length === 0) {
      setError('Ajoute au moins un exercice.')
      return null
    }
    if (!template) return createTemplate(clean, ids)
    await updateTemplate(template.id, { name: clean, exerciseIds: ids })
    return { ...template, name: clean, exerciseIds: ids }
  }

  const save = async () => {
    if (busy) return
    setBusy(true)
    try {
      if (await persist()) {
        writeDraft(draftKey, null)
        go('modeles')
      }
    } catch {
      setError("L'enregistrement a échoué. Réessaie.")
    } finally {
      setBusy(false)
    }
  }

  const begin = async () => {
    if (!template || busy) return
    // Une seule séance à la fois : celle en cours passe avant.
    if (
      active &&
      active.templateId !== template.id &&
      !window.confirm(`Ta séance ${active.name} est encore en cours. Termine-la avant d'en commencer une autre. Tu la reprends ?`)
    ) {
      return
    }
    setBusy(true)
    try {
      const saved = dirty ? await persist() : template
      if (!saved) return
      if (!active) await startSession(saved)
      else if (resuming) {
        // Séance de ce modèle déjà en cours : les exercices ajoutés la rejoignent.
        for (const id of saved.exerciseIds) if (!active.exerciseIds.includes(id)) await addExerciseToSession(active.id, id)
      }
      writeDraft(draftKey, null)
      go('seance')
    } catch {
      setError("La séance n'a pas pu démarrer. Réessaie.")
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!template || busy) return
    if (!window.confirm(`Supprimer la séance ${template.name} ? Les séances déjà faites restent dans ton historique.`)) return
    setBusy(true)
    try {
      await deleteTemplate(template.id)
      writeDraft(draftKey, null)
      go('modeles')
    } catch {
      setError("La suppression a échoué. Réessaie.")
      setBusy(false)
    }
  }

  return (
    <div className="page tpl-page">
      <Head
        title={template ? 'Modifier la séance' : 'Nouvelle séance'}
        subtitle={ids.length === 0 ? 'Choisis tes exercices, dans ton ordre' : plural(ids.length, 'exercice', 'exercices')}
        back="Retour à mes séances"
        onBack={leave}
      />

      {restored && (
        <p className="glass example-note" role="status">
          Brouillon non enregistré repris.
        </p>
      )}

      <section className="glass card">
        <label className="form-row">
          <span>Nom de la séance</span>
          <input
            className="field"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError('')
            }}
            placeholder="Push, Jambes, Haut du corps"
            maxLength={40}
            autoFocus={!template}
          />
        </label>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Exercices</h2>
        </div>
        {ids.length === 0 ? (
          <p className="glass empty">Aucun exercice pour l'instant.</p>
        ) : (
          <ol className="glass tpl-rows">
            {ids.map((id, i) => {
              const exercise = get(id)
              return (
                <li key={id}>
                  <MachinePhoto machine={exercise} className="queue-photo" />
                  <span className="queue-main">
                    <strong>{exercise.name}</strong>
                    <small>
                      {exercise.muscle}, {exercise.equipment.toLowerCase()}
                    </small>
                  </span>
                  <span className="tpl-moves">
                    <button type="button" className="icon-btn" aria-label={`Monter ${exercise.name}`} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp size={17} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Descendre ${exercise.name}`}
                      disabled={i === ids.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={17} />
                    </button>
                    <button type="button" className="icon-btn" aria-label={`Retirer ${exercise.name}`} onClick={() => setIds((list) => list.filter((x) => x !== id))}>
                      <X size={17} />
                    </button>
                  </span>
                </li>
              )
            })}
          </ol>
        )}
        <button type="button" className="btn-outline" onClick={() => setPicking(true)}>
          <Plus size={17} aria-hidden /> Ajouter un exercice
        </button>
      </section>

      {error && (
        <p className="tpl-error" role="alert">
          {error}
        </p>
      )}

      <button type="button" className="btn-primary" disabled={busy} onClick={save}>
        Enregistrer
      </button>

      {template && (
        <div className="tpl-more">
          <button type="button" className="btn-ghost btn-wide" disabled={busy} onClick={begin}>
            <Play size={16} aria-hidden />{' '}
            {resuming ? (dirty ? 'Enregistrer et reprendre' : 'Reprendre cette séance') : dirty ? 'Enregistrer et commencer' : 'Commencer cette séance'}
          </button>
          <button type="button" className="btn-link tpl-delete" disabled={busy} onClick={remove}>
            Supprimer cette séance
          </button>
        </div>
      )}

      {picking && (
        <ExercisePicker
          exclude={ids}
          onPick={(id) => {
            setIds((list) => (list.includes(id) ? list : [...list, id]))
            setError('')
            setPicking(false)
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  )
}

export function Templates({ go, param }: { go: Go; param: string | null }) {
  const templates = useTemplates()
  if (param === 'nouveau') return <Editor go={go} template={null} />
  if (templates === undefined) return <div className="page tpl-page" aria-busy="true" />
  if (param === null) return <List go={go} templates={templates} />
  const template = templates.find((t) => t.id === param)
  if (!template) return <Missing go={go} />
  return <Editor key={template.id} go={go} template={template} />
}
