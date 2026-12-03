import { useState } from 'react'
import { addGame, uid, useDB, type TrucoGame } from '../store'
import { Avatar, Stepper, go } from '../ui'

type Side = 0 | 1 | null

export default function NewTruco() {
  const db = useDB()
  const [side, setSide] = useState<Record<string, Side>>({})
  const [names, setNames] = useState<[string, string]>(['', ''])
  const [target, setTarget] = useState(12)

  const team = (t: 0 | 1) => db.players.filter((p) => side[p.id] === t)
  const autoName = (t: 0 | 1) => {
    const ps = team(t)
    return ps.length ? ps.map((p) => p.name).join(' & ') : t === 0 ? 'Nós' : 'Eles'
  }
  const finalName = (t: 0 | 1) => names[t].trim() || autoName(t)

  const start = () => {
    const used = db.players.filter((p) => side[p.id] != null)
    const g: TrucoGame = {
      id: uid(),
      kind: 'truco',
      createdAt: Date.now(),
      target,
      teams: [
        { name: finalName(0), playerIds: team(0).map((p) => p.id) },
        { name: finalName(1), playerIds: team(1).map((p) => p.id) },
      ],
      players: used.map((p) => ({ id: p.id, name: p.name, color: p.color })),
      events: [],
      status: 'active',
    }
    addGame(g)
    go(`/partida/${g.id}`)
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <a href="#/" className="back">
          ← Voltar
        </a>
        <h1>Nova partida de Truco</h1>
      </div>

      <section className="panel stack">
        <div>
          <h2 className="label">Times</h2>
          <p className="muted small">Escolha o time de cada jogador. Também dá para jogar só com o nome dos times.</p>
        </div>
        {db.players.length ? (
          <ul className="team-pick">
            {db.players.map((p) => (
              <li key={p.id}>
                <Avatar p={p} size={28} />
                <span className="entry-name">{p.name}</span>
                <span className="segmented tiny">
                  {([0, null, 1] as Side[]).map((s) => (
                    <button
                      key={String(s)}
                      type="button"
                      className={side[p.id] === s || (s === null && side[p.id] == null) ? 'on' : ''}
                      onClick={() => setSide((x) => ({ ...x, [p.id]: s }))}
                    >
                      {s === 0 ? 'Time 1' : s === 1 ? 'Time 2' : '—'}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">
            Nenhum jogador cadastrado. <a href="#/jogadores">Cadastrar jogadores</a>
          </p>
        )}
        <div className="team-names">
          {([0, 1] as const).map((t) => (
            <label key={t} className="field">
              <span className="small muted">Nome do time {t + 1}</span>
              <input
                id={`team-name-${t}`}
                placeholder={autoName(t)}
                value={names[t]}
                maxLength={30}
                onChange={(e) => setNames((n) => (t === 0 ? [e.target.value, n[1]] : [n[0], e.target.value]))}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="panel row-between">
        <span>Pontos para ganhar</span>
        <Stepper value={target} min={1} max={30} onChange={setTarget} label="Pontos para ganhar" />
      </section>

      <button className="btn primary big" onClick={start}>
        Começar: {finalName(0)} × {finalName(1)}
      </button>
    </div>
  )
}
