import { Eye, EyeOff, LogOut, RefreshCw, UserRoundCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { AuthResult } from '../data/api'
import { useCurrentProfile } from '../data/profile'
import { useAccount } from '../sync/account'
import { deleteAccount, keepAccount, pendingChanges, register, signIn, signOut } from '../sync/actions'
import { syncNow, useSyncState, type SyncState } from '../sync/engine'
import { Sheet } from '../ui'
import { CodeBox, copyText } from './CodeBox'

const time = (at: number) => new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

function syncLine(sync: SyncState): string {
  const waiting = sync.pending > 0 ? `, ${sync.pending} ${sync.pending > 1 ? 'changements' : 'changement'} en attente` : ''
  switch (sync.phase) {
    case 'syncing':
      return 'Synchro en cours…'
    case 'offline':
      return `Hors ligne${waiting}`
    case 'error':
      return `Synchro en échec : ${sync.message ?? 'réessaie plus tard'}${waiting}`
    case 'idle':
      return sync.lastSync ? `À jour, dernière synchro à ${time(sync.lastSync)}` : 'À jour'
    default:
      return ''
  }
}

const message = (err: unknown) => (err instanceof Error ? err.message : "Ça n'a pas marché. Réessaie.")

/** Fenêtre de connexion à un compte existant (pseudo et code). */
function LoginSheet({ pseudo, title, note, onClose }: { pseudo: string; title: string; note?: string; onClose: () => void }) {
  const [name, setName] = useState(pseudo)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await signIn(name, code)
      onClose()
    } catch (err) {
      setError(message(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title={title} subtitle={note} onClose={onClose}>
      <form className="sheet-body" onSubmit={submit} noValidate>
        <label className="form-row">
          <span>Pseudo</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" maxLength={24} />
        </label>
        <label className="form-row">
          <span>Code de connexion</span>
          <input
            className="field field-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="ABCD-EFGH-JK"
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={16}
            autoFocus
          />
        </label>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Connexion…' : 'Me connecter'}
        </button>
        {error && (
          <p className="form-note account-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  )
}

/** Carte du compte en ligne dans Profil : création, connexion, code, synchro, déconnexion. */
export function AccountCard() {
  const profile = useCurrentProfile()
  const account = useAccount()
  const sync = useSyncState()
  const [created, setCreated] = useState<AuthResult | null>(null)
  const [login, setLogin] = useState<'existing' | 'expired' | null>(null)
  const [visible, setVisible] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (account === undefined) return null

  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  if (!account) {
    return (
      <section className="glass card account-card">
        <div className="card-head">
          <div>
            <h2>Compte en ligne</h2>
            <p>Crée ton compte pour sauvegarder en ligne, voir tes scores sur PC et rejoindre tes potes au classement.</p>
          </div>
        </div>
        <button type="button" className="btn-primary" disabled={busy} onClick={() => run(async () => setCreated(await register(profile.pseudo, profile.chain)))}>
          {busy ? 'Création…' : `Créer mon compte « ${profile.pseudo} »`}
        </button>
        <button type="button" className="btn-link" onClick={() => setLogin('existing')}>
          J'ai déjà un compte
        </button>
        {error && (
          <p className="form-note account-error" role="alert">
            {error} {error.includes('pris') && 'Change ton pseudo plus haut, puis réessaie.'}
          </p>
        )}
        {created && (
          <Sheet title="Ton code de connexion" subtitle="Avec ton pseudo, il ouvre ton compte sur un autre appareil" onClose={() => undefined}>
            <div className="sheet-body">
              <CodeBox code={created.code ?? ''} />
              <button type="button" className="btn-primary" onClick={() => void keepAccount(created).then(() => setCreated(null))}>
                C'est noté
              </button>
            </div>
          </Sheet>
        )}
        {login && (
          <LoginSheet
            pseudo={profile.pseudo}
            title="Me connecter"
            note="Les données de ce téléphone rejoindront ce compte"
            onClose={() => setLogin(null)}
          />
        )}
      </section>
    )
  }

  if (!account.token) {
    return (
      <section className="glass card account-card">
        <div className="card-head">
          <div>
            <h2>Ta connexion a expiré</h2>
            <p>Reconnecte-toi avec ton code. Tes données restent sur ce téléphone en attendant.</p>
          </div>
        </div>
        <button type="button" className="btn-primary" onClick={() => setLogin('expired')}>
          Me reconnecter
        </button>
        {login && <LoginSheet pseudo={account.pseudo} title="Me reconnecter" onClose={() => setLogin(null)} />}
      </section>
    )
  }

  const leave = () =>
    run(async () => {
      const pending = await pendingChanges()
      const warn = pending > 0 ? ` ${pending} ${pending > 1 ? 'changements ne sont' : "changement n'est"} pas encore envoyé${pending > 1 ? 's' : ''} : ils seront envoyés d'abord si le réseau le permet, sinon perdus.` : ''
      if (!window.confirm(`Te déconnecter ? Les données de ce téléphone seront effacées, ton compte en ligne les garde.${warn}`)) return
      await signOut()
    })

  const remove = () =>
    run(async () => {
      if (!window.confirm('Supprimer ton compte en ligne ? Ton historique, tes séances et ta place dans les groupes seront effacés.')) return
      if (!window.confirm('Dernière confirmation : la suppression est définitive.')) return
      await deleteAccount()
    })

  return (
    <section className="glass card account-card">
      <div className="card-head">
        <div>
          <h2>
            <UserRoundCheck size={17} aria-hidden /> Compte en ligne
          </h2>
          <p className="sync-line" role="status">
            {syncLine(sync)}
          </p>
        </div>
        <button type="button" className="icon-btn" aria-label="Synchroniser maintenant" disabled={sync.phase === 'syncing'} onClick={() => void syncNow()}>
          <RefreshCw size={17} />
        </button>
      </div>
      <div className="form-row">
        <span>Code de connexion</span>
        <div className="code-row">
          <code>{account.code ? (visible ? account.code : '•••• •••• ••') : 'Pas gardé sur ce téléphone'}</code>
          {account.code && (
            <>
              <button type="button" className="icon-btn" aria-label={visible ? 'Masquer le code' : 'Afficher le code'} onClick={() => setVisible((v) => !v)}>
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
              <button type="button" className="btn-small" onClick={() => account.code && copyText(account.code, setCopied)}>
                {copied ? 'Copié' : 'Copier'}
              </button>
            </>
          )}
        </div>
      </div>
      <button type="button" className="btn-ghost btn-wide" disabled={busy} onClick={leave}>
        <LogOut size={16} aria-hidden /> Se déconnecter
      </button>
      <button type="button" className="btn-link account-delete" disabled={busy} onClick={remove}>
        Supprimer mon compte
      </button>
      {error && (
        <p className="form-note account-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
