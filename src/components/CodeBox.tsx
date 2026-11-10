import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

/** Copie dans le presse-papiers, sans planter quand il n'est pas disponible (page non sécurisée). */
export function copyText(text: string, done: (ok: boolean) => void) {
  const writing = navigator.clipboard?.writeText(text)
  if (!writing) return done(false)
  writing.then(
    () => done(true),
    () => done(false),
  )
}

/** Code en grand avec un bouton Copier. */
export function CodeBox({ code, label = 'Copier le code' }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="code-box">
      <div className="code-big">{code}</div>
      <button type="button" className="btn-ghost btn-wide" onClick={() => copyText(code, setCopied)}>
        {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copied ? 'Copié' : label}
      </button>
    </div>
  )
}
