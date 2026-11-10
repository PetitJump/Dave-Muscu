import { ArrowUp, ChevronRight, Dumbbell, Plus, Trophy } from 'lucide-react'
import { useState } from 'react'
import type { Go } from '../App'
import type { Exercise } from '../data/catalog'
import { useActiveSession, useCustomExercises, useExercises, useSessions, useSets, useTemplates } from '../data/hooks'
import { startSession } from '../data/repo'
import type { Template } from '../data/types'
import { formatDuration, localDay, longDay, monthKey, relativeDay } from '../domain/dates'
import { finished, sessionTotals, sessionsInMonth, weeklySessions } from '../domain/stats'
import { boardSessions, friendById } from '../mock'
import '../styles/home.css'
import { MachinePhoto, MiniBars, Section, Sheet, fr } from '../ui'

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const formatVolume = (kg: number) => (kg >= 1000 ? `${fr(kg / 1000)} t` : `${fr(kg, 0)} kg`)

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

export function Home({ go }: { go: Go }) {
  const sessions = useSessions()
  const templates = useTemplates()
  const active = useActiveSession()
  const sets = useSets()
  const custom = useCustomExercises()
  const { get } = useExercises()
  const [choosing, setChoosing] = useState(false)
  const [starting, setStarting] = useState(false)

  if (sessions === undefined || templates === undefined || active === undefined || sets === undefined || custom === undefined) {
    return <div className="page" aria-busy="true" />
  }

  const today = localDay()
  const done = finished(sessions)
  const thisMonth = sessionsInMonth(sessions, monthKey(today))
  const weeks = weeklySessions(sessions, 12, today)
  const latest = done[0]
  const totals = latest ? sessionTotals(latest, sets, get) : null

  // Dernière fois que chaque séance a été faite : les séances sont déjà de la plus récente à la plus ancienne.
  const lastDone = new Map<string, string>()
  for (const s of done) if (s.templateId && !lastDone.has(s.templateId)) lastDone.set(s.templateId, s.day)

  const start = async (template: Template | null) => {
    if (starting) return
    // Une seule séance à la fois : celle en cours passe avant.
    if (active) {
      const same = active.templateId === (template?.id ?? null)
      if (same || window.confirm(`Ta séance ${active.name} est encore en cours. Termine-la avant d'en commencer une autre. Tu la reprends ?`)) {
        go('seance')
      }
      return
    }
    setStarting(true)
    try {
      await startSession(template)
      go('seance')
    } finally {
      setStarting(false)
    }
  }

  const month = capitalize(new Date().toLocaleDateString('fr-FR', { month: 'long' }))

  return (
    <div className="page">
      <header className="top">
        <a className="top-brand" href="#accueil">
          <img src="/favicon.svg" alt="" width={36} height={36} />
          <span>Dave Muscu</span>
        </a>
        <p className="top-date">{longDay(today)}</p>
      </header>

      <div className="home-grid">
        <section className="hero-wrap">
          <span className="orb orb-a" aria-hidden />
          <span className="orb orb-b" aria-hidden />
          <div className="glass float hero">
            <div className="hero-copy">
              <p className="label">Séances au total</p>
              <p className="hero-figure">{done.length}</p>
              {thisMonth > 0 ? (
                <p className="delta">
                  <ArrowUp size={14} aria-hidden /> +{thisMonth} ce mois
                </p>
              ) : (
                <p className="label">{done.length > 0 ? 'Aucune ce mois' : 'Pas encore de séance'}</p>
              )}
            </div>
            <MiniBars values={weeks} label={`Séances par semaine sur 12 semaines, ${weeks[weeks.length - 1]} cette semaine`} />
            {active ? (
              <button type="button" className="btn-primary" onClick={() => go('seance')}>
                Reprendre la séance
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={() => setChoosing(true)}>
                Commencer une séance
              </button>
            )}
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <h2 className="home-board-title">
              {month}, Les potes <span className="tag tag-accent">Exemple</span>
            </h2>
            <button type="button" className="link" onClick={() => go('classement')}>
              Voir tout
            </button>
          </div>
          <ol className="glass board" aria-label="Classement d'exemple, séances du mois">
            {boardSessions.slice(0, 4).map((row, i) => {
              const friend = friendById(row.id)
              return (
                <li key={row.id} className={friend.me ? 'rank-row me' : 'rank-row'}>
                  <span className="rank">{i + 1}</span>
                  <span className="avatar">{friend.pseudo[0]}</span>
                  <span className="who">{friend.me ? 'Toi' : friend.pseudo}</span>
                  <span className="score">
                    {fr(row.value)} <small>séances</small>
                  </span>
                </li>
              )
            })}
          </ol>
        </section>

        <Section
          title="Mes séances"
          action={
            <button type="button" className="link" onClick={() => go('modeles')}>
              Gérer
            </button>
          }
        >
          {templates.length === 0 && <p className="home-hint">Crée ta première séance, ou copie celle d'un pote depuis le Classement.</p>}
          <div className="templates">
            {templates.map((t) => {
              const day = lastDone.get(t.id)
              return (
                <button key={t.id} type="button" className="glass template" disabled={starting} onClick={() => start(t)}>
                  <strong>{t.name}</strong>
                  <span>{mainMuscles(t.exerciseIds, get).join(', ') || 'Aucun exercice'}</span>
                  <small>
                    {plural(t.exerciseIds.length, 'exercice', 'exercices')}, {day ? relativeDay(day, today) : 'pas encore faite'}
                  </small>
                </button>
              )
            })}
            <button type="button" className="glass template template-free" onClick={() => go('modeles', 'nouveau')}>
              <Plus size={22} aria-hidden />
              <strong>Nouvelle séance</strong>
              <small>Tes exercices, dans ton ordre</small>
            </button>
            {templates.length === 0 && (
              <button type="button" className="glass template template-free" onClick={() => go('classement')}>
                <Trophy size={22} aria-hidden />
                <strong>Copier un pote</strong>
                <small>Depuis le Classement</small>
              </button>
            )}
          </div>
        </Section>

        {latest && totals && (
          <Section title="Dernière séance">
            <button type="button" className="glass last" onClick={() => go('bilan', latest.id)}>
              <div>
                <strong>{latest.name}</strong>
                <span>{capitalize(relativeDay(latest.day, today))}</span>
              </div>
              <dl>
                <div>
                  <dt>Durée</dt>
                  <dd>{formatDuration(totals.durationMs)}</dd>
                </div>
                <div>
                  <dt>Séries</dt>
                  <dd>{totals.sets}</dd>
                </div>
                <div>
                  <dt>Volume</dt>
                  <dd>{formatVolume(totals.volume)}</dd>
                </div>
              </dl>
              <ChevronRight size={18} aria-hidden />
            </button>
          </Section>
        )}
      </div>

      {choosing && (
        <Sheet
          title="Quelle séance ?"
          subtitle={templates.length > 0 ? 'Une de tes séances, ou une séance libre' : 'Pas encore de séance à toi'}
          onClose={() => setChoosing(false)}
        >
          <ul className="pick-list home-start">
            {templates.map((t) => (
              <li key={t.id}>
                <button type="button" disabled={starting} onClick={() => start(t)}>
                  <MachinePhoto machine={get(t.exerciseIds[0] ?? '')} className="queue-photo" />
                  <span className="queue-main">
                    <strong>{t.name}</strong>
                    <small>
                      {plural(t.exerciseIds.length, 'exercice', 'exercices')}
                      {t.exerciseIds.length > 0 ? `, ${mainMuscles(t.exerciseIds, get).join(', ')}` : ''}
                    </small>
                  </span>
                  <ChevronRight size={18} aria-hidden />
                </button>
              </li>
            ))}
            <li>
              <button type="button" disabled={starting} onClick={() => start(null)}>
                <span className="home-start-icon" aria-hidden>
                  <Dumbbell size={19} />
                </span>
                <span className="queue-main">
                  <strong>Séance libre</strong>
                  <small>Tu ajoutes les exercices au fil de la séance</small>
                </span>
                <ChevronRight size={18} aria-hidden />
              </button>
            </li>
            {templates.length === 0 && (
              <li>
                <button type="button" onClick={() => go('modeles', 'nouveau')}>
                  <span className="home-start-icon" aria-hidden>
                    <Plus size={19} />
                  </span>
                  <span className="queue-main">
                    <strong>Créer une séance</strong>
                    <small>Tes exercices, dans ton ordre</small>
                  </span>
                  <ChevronRight size={18} aria-hidden />
                </button>
              </li>
            )}
          </ul>
        </Sheet>
      )}
    </div>
  )
}
