import { useState } from 'react'
import { autoMaxCards } from '../lasquinha'
import { addGame, addPlayer, uid, useDB, type LasquinhaGame } from '../store'
import { Avatar, Segmented, Stepper, go } from '../ui'

export default function NewLasquinha() {
  const db = useDB()
  const [seats, setSeats] = useState<string[]>([])
  const [dealer, setDealer] = useState<string | null>(null)
  const [mode, setMode] = useState<'vidas' | 'contagem'>('vidas')
  const [lives, setLives] = useState(5)
  const [customMax, setCustomMax] = useState<number | null>(null)
  const [quickName, setQuickName] = useState('')

  const byId = new Map(db.players.map((p) => [p.id, p]))
  const seatPlayers = seats.map((id) => byId.get(id)).filter((p) => !!p)
  const autoMax = autoMaxCards(Math.max(seats.length, 1))
  const maxCards = customMax ? Math.min(customMax, autoMax) : autoMax

  const toggle = (id: string) => {
    setSeats((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
    if (dealer === id) setDealer(null)
  }
  const move = (i: number, d: -1 | 1) =>
    setSeats((s) => {
      const j = i + d
      if (j < 0 || j >= s.length) return s
      const n = [...s]
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })

  const quickAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickName.trim()) return
    const p = addPlayer(quickName)
    setSeats((s) => [...s, p.id])
    setQuickName('')
  }

  const start = () => {
    const g: LasquinhaGame = {
      id: uid(),
      kind: 'lasquinha',
      createdAt: Date.now(),
      mode,
      startLives: lives,
      maxCards: customMax,
      players: seatPlayers.map((p) => ({ id: p.id, name: p.name, color: p.color })),
      firstDealerId: dealer ?? seats[0],
      rounds: [],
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
        <h1>Nova partida de Lasquinha</h1>
      </div>

      <section className="panel stack">
        <h2 className="label">1 · Quem vai jogar</h2>
        {db.players.length > 0 ? (
          <div className="chips">
            {db.players.map((p) => (
              <button
                key={p.id}
                type="button"
                className={'pick-chip' + (seats.includes(p.id) ? ' on' : '')}
                onClick={() => toggle(p.id)}
                aria-pressed={seats.includes(p.id)}
              >
                <Avatar p={p} size={22} /> {p.name}
              </button>
            ))}
          </div>
        ) : null}
        <form className="add-row" onSubmit={quickAdd}>
          <input
            id="quick-player"
            placeholder="Adicionar novo jogador"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            maxLength={20}
            autoComplete="off"
          />
          <button className="btn" disabled={!quickName.trim()}>
            Adicionar
          </button>
        </form>
      </section>

      {seatPlayers.length > 0 ? (
        <section className="panel stack">
          <div>
            <h2 className="label">2 · Ordem na mesa</h2>
            <p className="muted small">Na ordem em que estão sentados. Marque quem dá as cartas primeiro.</p>
          </div>
          <ol className="seat-list">
            {seatPlayers.map((p, i) => {
              const isDealer = (dealer ?? seats[0]) === p.id
              return (
                <li key={p.id} className="seat">
                  <span className="seat-n">{i + 1}</span>
                  <Avatar p={p} size={28} />
                  <span className="seat-name">{p.name}</span>
                  <button
                    type="button"
                    className={'chip-btn' + (isDealer ? ' on' : '')}
                    onClick={() => setDealer(p.id)}
                  >
                    {isDealer ? 'Dá as cartas' : 'Dar as cartas'}
                  </button>
                  <span className="seat-move">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir">
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => move(i, 1)}
                      disabled={i === seatPlayers.length - 1}
                      aria-label="Descer"
                    >
                      ↓
                    </button>
                  </span>
                </li>
              )
            })}
          </ol>
        </section>
      ) : null}

      <section className="panel stack">
        <h2 className="label">3 · Modo de jogo</h2>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'vidas', label: 'Com vidas' },
            { value: 'contagem', label: 'Sem vidas (contagem)' },
          ]}
        />
        {mode === 'vidas' ? (
          <div className="stack">
            <p className="muted small">
              Quem perder todas as vidas está eliminado. Quando sobrarem 2 jogadores a partida acaba, e ganha quem tiver
              mais pontos.
            </p>
            <div className="row-between">
              <span>Vidas por jogador</span>
              <Stepper value={lives} min={1} max={30} onChange={setLives} label="Vidas" />
            </div>
            <div className="chips">
              {[3, 5, 7, 12].map((n) => (
                <button key={n} type="button" className={'chip-btn' + (lives === n ? ' on' : '')} onClick={() => setLives(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="muted small">
            Ninguém é eliminado. O app soma os pontos e as vidas perdidas (o “gap”) de cada um. As cartas sobem até o
            máximo e voltam para 1, sem parar, até vocês tocarem em <strong>Encerrar partida</strong>, e ganha quem tiver mais pontos.
          </p>
        )}
        <div className="row-between">
          <span>
            Máximo de cartas por jogador
            <span className="muted small block">
              {customMax ? 'Definido por vocês' : `Automático pelo baralho de 40 (${autoMax})`}
            </span>
          </span>
          <Stepper
            value={maxCards}
            min={1}
            max={autoMax}
            onChange={(v) => setCustomMax(v >= autoMax ? null : v)}
            label="Máximo de cartas"
          />
        </div>
      </section>

      <button className="btn primary big" disabled={seatPlayers.length < 2} onClick={start}>
        {seatPlayers.length < 2 ? 'Escolha pelo menos 2 jogadores' : `Começar com ${seatPlayers.length} jogadores`}
      </button>
    </div>
  )
}
