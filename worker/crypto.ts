const encoder = new TextEncoder()

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

export async function sha256(text: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))))
}

export const randomHex = (bytes: number) => toHex(crypto.getRandomValues(new Uint8Array(bytes)))

/** Jeton de session : 256 bits aléatoires, en base64url. */
export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/** 31 caractères sans ambiguïté à l'écrit : ni I, L, O, ni 0, 1. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** Code aléatoire sans biais (tirage rejeté au-delà d'un multiple de 31). */
export function randomCode(length: number): string {
  let out = ''
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < 248) out += ALPHABET[byte % 31]
      if (out.length === length) break
    }
  }
  return out
}

/** Majuscules, sans tirets ni espaces : « k7xp-m2qr 94 » devient « K7XPM2QR94 ». */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Découpe par blocs de 4 : « K7XPM2QR94 » devient « K7XP-M2QR-94 ». */
export const formatCode = (code: string) => code.match(/.{1,4}/g)?.join('-') ?? code

/** Comparaison en temps constant de deux empreintes de même longueur. */
export function sameDigest(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
