import { Check, Copy } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { AuthResult } from '../data/api'
import { createProfile } from '../data/repo'
import { CHAIN_LABEL, type Chain } from '../data/types'
import { formatPersonalCode, keepAccount, register, signIn } from '../sync/actions'
import { ApiFailure } from '../sync/api'
import '../styles/welcome.css'
import { Segmented } from '../ui'

const CHAINS = (Object.keys(CHAIN_LABEL) as Chain[]).map((value) => ({ value, label: CHAIN_LABEL[value] }))

type Mode = 'nouveau' | 'connexion'

const MODES: { value: Mode; label: string }[] = [
  { value: 'nouveau', label: 'Nouveau profil' },
  { value: 'connexion', label: "J'ai un profil" },
]

/** Refus que la personne corrige elle-même : pseudo invalide ou déjà pris, trop d'essais. */
const fixable = (error: unknown): error is ApiFailure => error instanceof ApiFailure && [400, 409, 429].includes(error.status)

/** Bouton Copier. Sans presse-papiers (adresse non sécurisée, vieux navigateur), il le dit au lieu de planter. */
export function CopyButton({ text, className = 'btn-ghost btn-wide' }: { text: string; className?: string }) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setResult('copied')
    } catch {
      setResult('failed')
    }
  }
  return (
    <button type="button" className={className} onClick={copy}>
      {result === 'copied' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {result === 'copied' ? 'Copié' : result === 'failed' ? 'Copie impossible ici' : 'Copier'}
    </button>
  )
}

/** Champ du code de connexion, remis au format XXXX-XXXX-XX pendant la frappe. */
export function CodeInput({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <input
      className="field field-code"
      value={value}
      onChange={(e) => onChange(formatPersonalCode(e.target.value))}
      placeholder="XXXX-XXXX-XX"
      autoCapitalize="characters"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
    />
  )
}

/** Code du compte qui vient d'être créé. « C'est noté » garde le compte sur ce téléphone. */
export function NewCode({ code, busy, error, onDone }: { code: string; busy: boolean; error: string; onDone: () => void }) {
  return (
    <div className="new-code">
      <div className="code-big new-code-value">{code}</div>
      <CopyButton text={code} />
      <p className="new-code-help">Avec ton pseudo, il ouvre ton compte sur un autre téléphone ou sur PC. Garde-le.</p>
      <button type="button" className="btn-primary" disabled={busy} onClick={onDone}>
        C'est noté
      </button>
      {error && (
        <p className="form-note welcome-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

/** Premier écran, tant qu'aucun profil n'existe sur ce téléphone. App passe seul sur l'accueil dès qu'il existe. */
export function Welcome() {
  const [mode, setMode] = useState<Mode>('nouveau')
  const [pseudo, setPseudo] = useState('')
  const [chain, setChain] = useState<Chain>('basic-fit')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  /** Serveur injoignable : on propose de commencer sans compte. */
  const [canSkip, setCanSkip] = useState(false)
  const [created, setCreated] = useState<AuthResult | null>(null)

  const name = pseudo.trim()
  const validName = name.length >= 2 && name.length <= 24

  const fail = (message: string, skip = false) => {
    setError(message)
    setCanSkip(skip)
  }

  const switchMode = (next: Mode) => {
    if (busy) return
    setMode(next)
    fail('')
  }

  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!validName) return fail('Ton pseudo doit faire entre 2 et 24 caractères.')
    setBusy(true)
    fail('')
    try {
      const result = await register(name, chain)
      // Le code s'affiche avant d'enregistrer le compte. Sans code renvoyé, le compte est gardé tout de suite.
      if (result.code) setCreated(result)
      else await keepAccount(result)
    } catch (err) {
      if (fixable(err)) fail(err.message)
      else if (err instanceof ApiFailure && err.offline) fail('Pas de réseau. Il en faut pour créer ton compte.', true)
      else fail(err instanceof ApiFailure ? err.message : "Ton compte n'a pas pu être créé.", true)
    } finally {
      setBusy(false)
    }
  }

  const skip = async () => {
    if (busy) return
    if (!validName) return fail('Ton pseudo doit faire entre 2 et 24 caractères.', true)
    setBusy(true)
    try {
      await createProfile(name, chain)
    } catch {
      fail("Ton profil n'a pas pu être enregistré. Réessaie.", true)
      setBusy(false)
    }
  }

  const keep = async () => {
    if (!created || busy) return
    setBusy(true)
    setError('')
    try {
      await keepAccount(created)
    } catch {
      setError("Ton compte n'a pas pu être enregistré sur ce téléphone. Réessaie.")
      setBusy(false)
    }
  }

  const login = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!name) return fail('Entre ton pseudo.')
    if (!code) return fail('Entre ton code de connexion.')
    setBusy(true)
    fail('')
    try {
      // Le profil du compte est enregistré avant la fin de la synchro : App passe alors sur l'accueil.
      await signIn(name, code)
    } catch (err) {
      if (err instanceof ApiFailure) fail(err.offline ? 'Pas de réseau. Il en faut pour retrouver ton compte.' : err.message)
      else fail('La connexion a échoué. Réessaie.')
      setBusy(false)
    }
  }

  const pseudoField = (label: string, autoComplete: string) => (
    <label className="form-row">
      <span>{label}</span>
      <input
        className="field"
        value={pseudo}
        onChange={(e) => {
          setPseudo(e.target.value)
          fail('')
        }}
        placeholder="Ton pseudo"
        autoComplete={autoComplete}
        spellCheck={false}
        maxLength={24}
      />
    </label>
  )

  const errorNote = error && (
    <p className="form-note welcome-error" role="alert">
      {error}
    </p>
  )

  return (
    <div className="page welcome">
      <header className="welcome-head">
        <img src="/favicon.svg" alt="" width={76} height={76} />
        <h1>Dave Muscu</h1>
        <p>Ton carnet de muscu, entre potes.</p>
      </header>

      {created ? (
        <section className="glass card welcome-card">
          <h2>Ton code de connexion</h2>
          <NewCode code={created.code ?? ''} busy={busy} error={error} onDone={keep} />
        </section>
      ) : (
        <div className="glass card welcome-card">
          <Segmented label="Choix du profil" value={mode} onChange={switchMode} options={MODES} />

          {mode === 'nouveau' ? (
            <form className="welcome-form" onSubmit={create} noValidate>
              {pseudoField('Pseudo, de 2 à 24 caractères', 'nickname')}
              <div className="form-row">
                <span>Ta salle</span>
                <Segmented label="Ta salle" value={chain} onChange={setChain} options={CHAINS} />
              </div>
              <button type="submit" className="btn-primary" disabled={busy}>
                Créer mon profil
              </button>
              {errorNote}
              {canSkip && (
                <>
                  <button type="button" className="btn-link" disabled={busy} onClick={skip}>
                    Continuer sans compte
                  </button>
                  <p className="form-note">Tu pourras créer ton compte plus tard, dans Profil.</p>
                </>
              )}
            </form>
          ) : (
            <form className="welcome-form" onSubmit={login} noValidate>
              {pseudoField('Pseudo', 'username')}
              <label className="form-row">
                <span>Code de connexion</span>
                <CodeInput
                  value={code}
                  onChange={(next) => {
                    setCode(next)
                    fail('')
                  }}
                />
              </label>
              <button type="submit" className="btn-primary" disabled={busy}>
                Me connecter
              </button>
              {busy && (
                <p className="form-note" role="status">
                  Récupération de ton historique…
                </p>
              )}
              {errorNote}
            </form>
          )}
        </div>
      )}
    </div>
  )
}
