import { ChartLine, Dumbbell, House, Trophy, UserRound, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { buildExercises, ExercisesContext, useCustomExercises, useProfile } from './data/hooks'
import { ProfileContext } from './data/profile'
import { closeStaleSession } from './data/repo'
import { useAccount } from './sync/account'
import { startAutoSync } from './sync/engine'
import { Home } from './screens/Home'
import { Machines } from './screens/Machines'
import { Profile } from './screens/Profile'
import { Ranking } from './screens/Ranking'
import { Scores } from './screens/Scores'
import { Session } from './screens/Session'
import { Summary } from './screens/Summary'
import { Templates } from './screens/Templates'
import { Welcome } from './screens/Welcome'

export type Screen = 'accueil' | 'seance' | 'bilan' | 'modeles' | 'machines' | 'scores' | 'classement' | 'profil'

/** Navigation par l'adresse : #ecran ou #ecran/parametre (ex. #modeles/nouveau). */
export type Go = (screen: Screen, param?: string) => void

const SCREENS: Screen[] = ['accueil', 'seance', 'bilan', 'modeles', 'machines', 'scores', 'classement', 'profil']

const NAV: { id: Screen; label: string; icon: LucideIcon }[] = [
  { id: 'accueil', label: 'Accueil', icon: House },
  { id: 'machines', label: 'Machines', icon: Dumbbell },
  { id: 'scores', label: 'Scores', icon: ChartLine },
  { id: 'classement', label: 'Classement', icon: Trophy },
  { id: 'profil', label: 'Profil', icon: UserRound },
]

interface Route {
  screen: Screen
  param: string | null
}

function readRoute(): Route {
  let hash = location.hash.slice(1)
  try {
    hash = decodeURIComponent(hash)
  } catch {
    // Adresse mal formée : on retombe sur l'accueil.
    return { screen: 'accueil', param: null }
  }
  const [head, ...rest] = hash.split('/')
  const screen = SCREENS.includes(head as Screen) ? (head as Screen) : 'accueil'
  return { screen, param: rest.join('/') || null }
}

export default function App() {
  const profile = useProfile()
  const custom = useCustomExercises()
  const exercises = useMemo(() => (custom ? buildExercises(custom) : null), [custom])
  const [route, setRoute] = useState<Route>(readRoute)
  const account = useAccount()
  const token = account?.token

  // Synchro automatique avec le serveur, seulement avec un compte connecté.
  useEffect(() => {
    if (!token) return
    return startAutoSync()
  }, [token])

  // Une séance oubliée ouverte depuis des heures est close au lancement,
  // et quand l'appli revient au premier plan (elle peut rester ouverte des jours en fond).
  useEffect(() => {
    void closeStaleSession()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void closeStaleSession()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go: Go = (screen, param) => {
    location.hash = param ? `${screen}/${encodeURIComponent(param)}` : screen
  }

  if (profile === undefined || exercises === null) {
    return (
      <div className="app">
        <div className="aura" aria-hidden />
      </div>
    )
  }

  if (profile === null) {
    return (
      <div className="app" data-screen="bienvenue">
        <div className="aura" aria-hidden />
        <main className="main">
          <Welcome />
        </main>
      </div>
    )
  }

  const { screen, param } = route
  const navScreen = screen === 'modeles' || screen === 'bilan' ? 'accueil' : screen

  return (
    <ProfileContext.Provider value={profile}>
      <ExercisesContext.Provider value={exercises}>
      <div className="app" data-screen={screen}>
        <div className="aura" aria-hidden />
        <nav className="nav glass float" aria-label="Navigation principale">
          <a className="brand" href="#accueil">
            <img src="/favicon.svg" alt="" width={34} height={34} />
            <span>Dave Muscu</span>
          </a>
          <div className="nav-items">
            {NAV.map(({ id, label, icon: Icon }) => (
              <a key={id} href={`#${id}`} className="nav-item" aria-current={navScreen === id ? 'page' : undefined}>
                <Icon size={21} strokeWidth={1.8} />
                <span>{label}</span>
              </a>
            ))}
          </div>
        </nav>
        <main className="main" key={`${screen}/${param ?? ''}`}>
          {screen === 'accueil' && <Home go={go} />}
          {screen === 'seance' && <Session go={go} />}
          {screen === 'bilan' && <Summary go={go} sessionId={param} />}
          {screen === 'modeles' && <Templates go={go} param={param} />}
          {screen === 'machines' && <Machines />}
          {screen === 'scores' && <Scores />}
          {screen === 'classement' && <Ranking />}
          {screen === 'profil' && <Profile />}
        </main>
      </div>
      </ExercisesContext.Provider>
    </ProfileContext.Provider>
  )
}
