import { useState } from 'react'
import { useDB } from '../store'
import { Empty, GameRow, Segmented } from '../ui'

export default function History() {
  const db = useDB()
  const [filter, setFilter] = useState<'all' | 'lasquinha' | 'truco'>('all')
  const games = [...db.games]
    .filter((g) => filter === 'all' || g.kind === filter)
    .sort((a, b) => b.createdAt - a.createdAt)

  return (
    <div className="stack-lg">
      <div className="page-head">
        <h1>Histórico</h1>
        <p className="muted">Toque numa partida para ver o placar rodada a rodada.</p>
      </div>
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Todas' },
          { value: 'lasquinha', label: 'Lasquinha' },
          { value: 'truco', label: 'Truco' },
        ]}
      />
      {games.length === 0 ? (
        <Empty title="Nenhuma partida ainda">As partidas aparecem aqui assim que começam.</Empty>
      ) : (
        <div className="list">
          {games.map((g) => (
            <GameRow key={g.id} g={g} />
          ))}
        </div>
      )}
    </div>
  )
}
