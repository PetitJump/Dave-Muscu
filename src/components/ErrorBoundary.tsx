import { Component, type ReactNode } from 'react'

/** Dernier filet : une erreur d'affichage montre un message au lieu d'une page blanche. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="app" data-screen="bienvenue">
        <div className="aura" aria-hidden />
        <main className="main">
          <section className="glass card" role="alert">
            <h2>Un problème est survenu</h2>
            <p>Tes données restent enregistrées sur ce téléphone. Recharge l'appli pour continuer.</p>
            <button type="button" className="btn-primary" onClick={() => {
                location.hash = 'accueil'
                location.reload()
              }}>
              Recharger
            </button>
          </section>
        </main>
      </div>
    )
  }
}
