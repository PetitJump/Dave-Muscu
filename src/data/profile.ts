import { createContext, useContext } from 'react'
import type { Profile } from './types'

/** Profil de la personne connectée, fourni par App une fois le profil créé. */
export const ProfileContext = createContext<Profile | null>(null)

export function useCurrentProfile(): Profile {
  const profile = useContext(ProfileContext)
  if (!profile) throw new Error('Profil absent : cet écran doit être sous ProfileContext.')
  return profile
}
