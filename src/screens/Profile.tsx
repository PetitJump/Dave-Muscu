import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, Download, FlaskConical, Monitor, Smartphone, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { AccountCard } from '../components/AccountCard'
import { hasData, loadDemo } from '../data/demo'
import { useCurrentProfile } from '../data/profile'
import { clearAll, exportBackup, importBackup, updateProfile } from '../data/repo'
import { CHAIN_LABEL, type Chain } from '../data/types'
import { localDay } from '../domain/dates'
import { useAccount } from '../sync/account'
import { updateAccount } from '../sync/actions'
import '../styles/profile.css'
import { Segmented } from '../ui'

const CHAINS = (Object.keys(CHAIN_LABEL) as Chain[]).map((value) => ({ value, label: CHAIN_LABEL[value] }))

const NOT_A_BACKUP = "Ce fichier n'est pas une sauvegarde Dave Muscu."

export function Profile() {
  const profile = useCurrentProfile()
  const account = useAccount()
  // Même test que loadDemo : l'exemple ne se charge que sur une appli vide.
  const filled = useLiveQuery(hasData, [])
  const [draft, setDraft] = useState(profile.pseudo)
  const [saved, setSaved] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const clean = draft.trim()
  const changed = clean !== profile.pseudo
  const valid = clean.length >= 2 && clean.length <= 24

  const savePseudo = async (e: FormEvent) => {
    e.preventDefault()
    if (!changed || !valid) return
    try {
      // Avec un compte en ligne, le pseudo change aussi côté serveur (réseau nécessaire).
      if (account?.token) await updateAccount({ pseudo: clean })
      else await updateProfile({ pseudo: clean })
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Le pseudo n'a pas pu être changé.")
      return
    }
    setDraft(clean)
    setSaved(true)
  }

  /** Lance une action sur les données, une seule à la fois, et affiche son résultat. */
  const run = async (action: () => Promise<string>) => {
    if (busy) return
    setBusy(true)
    setStatus('')
    try {
      setStatus(await action())
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Ça n'a pas marché. Réessaie.")
    } finally {
      setBusy(false)
    }
  }

  const exportData = () =>
    run(async () => {
      const backup = await exportBackup()
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `dave-muscu-sauvegarde-${localDay()}.json`
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      return 'Sauvegarde téléchargée. Garde le fichier de côté.'
    })

  const importData = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Vide le champ : le même fichier pourra être choisi de nouveau.
    e.target.value = ''
    if (!file) return
    void run(async () => {
      let data: unknown
      try {
        data = JSON.parse(await file.text())
      } catch {
        throw new Error(NOT_A_BACKUP)
      }
      const added = await importBackup(data)
      if (added === 0) return 'Import terminé : rien de nouveau dans ce fichier.'
      return `Import terminé : ${added} ${added > 1 ? 'lignes ajoutées' : 'ligne ajoutée'}.`
    })
  }

  const tryDemo = () =>
    run(async () => {
      await loadDemo()
      return "Données d'exemple chargées. Va voir l'accueil et tes scores."
    })

  const wipe = async () => {
    if (busy) return
    const ok = window.confirm(
      'Tout effacer de ce téléphone ? Ton profil, tes séances, tes séries et ton poids seront supprimés. Ce sera définitif. Exporte une sauvegarde avant si tu veux les garder.',
    )
    if (!ok) return
    setBusy(true)
    try {
      await clearAll()
      // App repasse seul sur l'écran de bienvenue. Le prochain profil arrivera sur l'accueil.
      location.replace('#accueil')
    } catch {
      setStatus("L'effacement a échoué. Réessaie.")
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>Profil</h1>
      </header>

      <div className="profile-grid">
        <section className="glass card profile-card profile-me">
          <span className="avatar avatar-big" aria-hidden>
            {Array.from(profile.pseudo)[0]?.toUpperCase()}
          </span>
          <div>
            <h2>{profile.pseudo}</h2>
            <p>{CHAIN_LABEL[profile.chain]}</p>
          </div>
          <form className="profile-pseudo profile-span" onSubmit={savePseudo} noValidate>
            <label className="form-row">
              <span>Pseudo</span>
              <input
                className="field"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value)
                  setSaved(false)
                }}
                autoComplete="nickname"
                spellCheck={false}
                maxLength={24}
              />
            </label>
            <button type="submit" className="btn-ghost" disabled={!changed || !valid}>
              {saved && !changed ? 'Enregistré' : 'Enregistrer'}
            </button>
            {changed && !valid && <span className="profile-hint">De 2 à 24 caractères.</span>}
          </form>
          <div className="form-row profile-span">
            <span>Ta salle</span>
            <Segmented label="Ta salle" value={profile.chain} onChange={(chain) => void (account?.token ? updateAccount({ chain }) : updateProfile({ chain })).catch((err: unknown) => setStatus(err instanceof Error ? err.message : "La salle n'a pas pu être changée."))} options={CHAINS} />
          </div>
        </section>

        <section className="glass card profile-data">
          <div className="card-head">
            <div>
              <h2>Données</h2>
              <p>Tout est enregistré sur ce téléphone. Exporte une sauvegarde de temps en temps.</p>
            </div>
          </div>
          <div className="profile-actions">
            <button type="button" className="btn-ghost btn-wide" disabled={busy} onClick={exportData}>
              <Download size={16} aria-hidden /> Exporter
            </button>
            <button type="button" className="btn-ghost btn-wide" disabled={busy} onClick={() => fileInput.current?.click()}>
              <Upload size={16} aria-hidden /> Importer
            </button>
          </div>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importData} />
          {status && (
            <p className="form-note" role="status">
              {status}
            </p>
          )}
          {filled === false && (
            <div className="profile-demo">
              <p>Pour essayer l'appli avant de t'y mettre : 12 semaines de séances d'exemple. Tout effacer te remet ensuite à zéro.</p>
              <button type="button" className="btn-ghost btn-wide" disabled={busy} onClick={tryDemo}>
                <FlaskConical size={16} aria-hidden /> Charger des données d'exemple
              </button>
            </div>
          )}
          <button type="button" className="btn-link profile-wipe" disabled={busy} onClick={wipe}>
            Tout effacer
          </button>
        </section>

        <AccountCard />

        <section className="glass card info">
          <Monitor size={20} aria-hidden />
          <div>
            <h2>Voir tes scores sur PC</h2>
            <p>Ouvre {location.origin} sur ton PC, puis connecte-toi avec ton pseudo et ton code.</p>
          </div>
        </section>

        <section className="glass card info">
          <Smartphone size={20} aria-hidden />
          <div>
            <h2>Installer sur l'écran d'accueil</h2>
            <p>Sur iPhone : Partager, puis Sur l'écran d'accueil. Sur Android : menu du navigateur, puis Installer.</p>
          </div>
        </section>

        <section className="glass card info">
          <Camera size={20} aria-hidden />
          <div>
            <h2>Photos des machines</h2>
            <p>Photos des fabricants, affichées depuis leur site.</p>
          </div>
        </section>
      </div>
    </div>
  )
}
