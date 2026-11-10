import { useState, type FormEvent } from 'react'
import { createProfile } from '../data/repo'
import { CHAIN_LABEL, type Chain } from '../data/types'
import '../styles/welcome.css'
import { Segmented } from '../ui'

const CHAINS = (Object.keys(CHAIN_LABEL) as Chain[]).map((value) => ({ value, label: CHAIN_LABEL[value] }))

/** Premier écran, tant qu'aucun profil n'existe sur ce téléphone. */
export function Welcome() {
  const [pseudo, setPseudo] = useState('')
  const [chain, setChain] = useState<Chain>('basic-fit')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    const name = pseudo.trim()
    if (name.length < 2 || name.length > 24) {
      setError('Ton pseudo doit faire entre 2 et 24 caractères.')
      return
    }
    setSaving(true)
    try {
      // App passe seul sur l'accueil dès que le profil existe.
      await createProfile(name, chain)
    } catch {
      setError("Ton profil n'a pas pu être enregistré. Réessaie.")
      setSaving(false)
    }
  }

  return (
    <div className="page welcome">
      <header className="welcome-head">
        <img src="/favicon.svg" alt="" width={76} height={76} />
        <h1>Dave Muscu</h1>
        <p>Ton carnet de muscu, entre potes.</p>
      </header>

      <form className="glass card welcome-card" onSubmit={submit} noValidate>
        <label className="form-row">
          <span>Pseudo, de 2 à 24 caractères</span>
          <input
            className="field"
            value={pseudo}
            onChange={(e) => {
              setPseudo(e.target.value)
              setError('')
            }}
            placeholder="Ton pseudo"
            autoComplete="nickname"
            spellCheck={false}
            maxLength={24}
          />
        </label>
        <div className="form-row">
          <span>Ta salle</span>
          <Segmented label="Ta salle" value={chain} onChange={setChain} options={CHAINS} />
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>
          Créer mon profil
        </button>
        {error && (
          <p className="form-note welcome-error" role="alert">
            {error}
          </p>
        )}
        <p className="form-note">Pour l'instant, tout reste sur ce téléphone. Les comptes et le classement entre potes arrivent bientôt.</p>
      </form>
    </div>
  )
}
