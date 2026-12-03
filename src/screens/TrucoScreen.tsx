import { useState } from 'react'
import { addGame, deleteGame, uid, updateGame, type TrucoGame } from '../store'
import { Avatar, formatDate, go } from '../ui'

const VALUES = [
  { pts: 1, label: '+1' },
  { pts: 3, label: 'Truco +3' },
  { pts: 6, label: 'Seis +6' },
  { pts: 9, label: 'Nove +9' },
  { pts: 12, label: 'Doze +12' },
]

export function trucoScore(g: TrucoGame): [number, number] {
  const s: [number, number] = [0, 0]
  for (const e of g.events) s[e.team] += e.points
  return s
}

export default function TrucoScreen({ game: g }: { game: TrucoGame }) {
  const [confirmDel, setConfirmDel] = useState(false)
  const score = trucoScore(g)
  const finished = g.status === 'finished'
  const byId = new Map(g.players.map((p) => [p.id, p]))
  const maoDeOnze = (t: 0 | 1) => !finished && score[t] === g.target - 1
  const ferro = maoDeOnze(0) && maoDeOnze(1)

  const add = (team: 0 | 1, points: number) => {
    updateGame<TrucoGame>(g.id, (x) => {
      const nx: TrucoGame = { ...x, events: [...x.events, { team, points, at: Date.now() }] }
      const s = trucoScore(nx)
      if (s[team] >= x.target) return { ...nx, status: 'finished', finishedAt: Date.now(), winnerTeam: team }
      return nx
    })
  }

  const undo = () =>
    updateGame<TrucoGame>(g.id, (x) => ({
      ...x,
      events: x.events.slice(0, -1),
      status: 'active',
      finishedAt: undefined,
      winnerTeam: undefined,
    }))

  const rematch = () => {
    const ng: TrucoGame = { ...g, id: uid(), createdAt: Date.now(), events: [], status: 'active', finishedAt: undefined, winnerTeam: undefined }
    addGame(ng)
    go(`/partida/${ng.id}`)
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <a href="#/" className="back">
          ← Início
        </a>
        <div className="row-between wrap">
          <h1>Truco</h1>
          <span className="chip">
            até {g.target} · {formatDate(g.createdAt)}
          </span>
        </div>
      </div>

      {finished && g.winnerTeam != null ? (
        <section className="banner">
          <div className="banner-trophy">🏆</div>
          <div>
            <div className="banner-title">{g.teams[g.winnerTeam].name} venceu</div>
            <div className="muted small">
              {score[g.winnerTeam]} × {score[g.winnerTeam === 0 ? 1 : 0]}
            </div>
          </div>
        </section>
      ) : null}

      {ferro ? (
        <div className="callout testa">
          <strong>Mão de ferro:</strong> os dois times estão com {g.target - 1}. Jogam sem ver as cartas e quem ganhar a mão leva.
        </div>
      ) : null}

      <div className="truco-board">
        {([0, 1] as const).map((t) => (
          <section key={t} className={'truco-team' + (finished && g.winnerTeam === t ? ' win' : '')}>
            <div className="truco-team-head">
              <span className="truco-team-name">{g.teams[t].name}</span>
              <span className="truco-avatars">
                {g.teams[t].playerIds.map((id) => {
                  const p = byId.get(id)
                  return p ? <Avatar key={id} p={p} size={22} /> : null
                })}
              </span>
            </div>
            <div className="truco-score">{score[t]}</div>
            <div className="truco-progress">
              <span style={{ width: `${Math.min(100, (score[t] / g.target) * 100)}%` }} />
            </div>
            {maoDeOnze(t) && !ferro ? <span className="chip dealer">Mão de {g.target - 1}: vale 3</span> : null}
            {!finished ? (
              <div className="truco-buttons">
                {VALUES.map((v) => (
                  <button key={v.pts} className={'btn ' + (v.pts === 1 ? 'primary' : '')} onClick={() => add(t, v.pts)}>
                    {v.label}
                  </button>
                ))}
              </div>
            ) : null}
          </section>
        ))}
      </div>

      {g.events.length > 0 ? (
        <section className="stack">
          <h2 className="label">Mãos</h2>
          <ol className="event-log">
            {[...g.events]
              .map((e, i) => ({ e, i }))
              .reverse()
              .map(({ e, i }) => (
                <li key={i}>
                  <span className="muted">{i + 1}.</span> {g.teams[e.team].name}{' '}
                  <strong>+{e.points}</strong>
                </li>
              ))}
          </ol>
        </section>
      ) : null}

      {confirmDel ? (
        <div className="confirm-box">
          <p>Apagar esta partida do histórico? Não dá para desfazer.</p>
          <div className="row">
            <button className="btn danger" onClick={() => (deleteGame(g.id), go('/historico'))}>
              Apagar
            </button>
            <button className="btn ghost" onClick={() => setConfirmDel(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="row wrap actions">
          {finished ? (
            <button className="btn primary" onClick={rematch}>
              Revanche
            </button>
          ) : null}
          {g.events.length > 0 ? (
            <button className="btn ghost" onClick={undo}>
              Desfazer último ponto
            </button>
          ) : null}
          <button className="btn ghost danger-text" onClick={() => setConfirmDel(true)}>
            Apagar partida
          </button>
        </div>
      )}
    </div>
  )
}
