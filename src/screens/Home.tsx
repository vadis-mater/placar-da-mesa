import { useDB } from '../store'
import { GameRow, go } from '../ui'

export default function Home() {
  const db = useDB()
  const sorted = [...db.games].sort((a, b) => b.createdAt - a.createdAt)
  const active = sorted.filter((g) => g.status === 'active')
  const recent = sorted.filter((g) => g.status === 'finished').slice(0, 3)

  return (
    <div className="stack-lg">
      <section className="start-grid">
        <button className="start-card lasquinha" onClick={() => go('/nova/lasquinha')}>
          <span className="start-suit">♠</span>
          <span className="start-name">Lasquinha</span>
          <span className="muted small">Palpites, vidas e pontos</span>
          <span className="start-cta">Nova partida →</span>
        </button>
        <button className="start-card truco" onClick={() => go('/nova/truco')}>
          <span className="start-suit">♦</span>
          <span className="start-name">Truco</span>
          <span className="muted small">Placar por dupla até 12</span>
          <span className="start-cta">Nova partida →</span>
        </button>
      </section>

      {db.players.length === 0 ? (
        <div className="callout">
          <strong>Primeiro passo:</strong> cadastre quem joga com você em{' '}
          <a href="#/jogadores">Jogadores</a>. Os perfis ficam salvos para as próximas partidas.
        </div>
      ) : null}

      {active.length > 0 ? (
        <section className="stack">
          <h2 className="label">Em andamento</h2>
          <div className="list">
            {active.map((g) => (
              <GameRow key={g.id} g={g} />
            ))}
          </div>
        </section>
      ) : null}

      {recent.length > 0 ? (
        <section className="stack">
          <div className="row-between">
            <h2 className="label">Últimas partidas</h2>
            <a href="#/historico" className="small">
              Ver histórico
            </a>
          </div>
          <div className="list">
            {recent.map((g) => (
              <GameRow key={g.id} g={g} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
