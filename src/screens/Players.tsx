import { useMemo, useRef, useState } from 'react'
import { computeLasquinha } from '../lasquinha'
import {
  PLAYER_COLORS,
  addPlayer,
  isValidDB,
  recolorPlayer,
  removePlayer,
  renamePlayer,
  replaceDB,
  useDB,
  type DB,
  type Player,
} from '../store'
import { Avatar, Empty } from '../ui'

type Stats = {
  fGames: number
  fWins: number
  fPoints: number
  fHits: number
  fBets: number
  tGames: number
  tWins: number
}

function statsFor(db: DB) {
  const m = new Map<string, Stats>()
  const get = (id: string) => {
    if (!m.has(id)) m.set(id, { fGames: 0, fWins: 0, fPoints: 0, fHits: 0, fBets: 0, tGames: 0, tWins: 0 })
    return m.get(id)!
  }
  for (const g of db.games) {
    if (g.kind === 'lasquinha') {
      const st = computeLasquinha(g)
      for (const p of st.players) {
        const s = get(p.id)
        if (g.status === 'finished') s.fGames++
        if (g.winnerIds?.includes(p.id)) s.fWins++
        s.fPoints += p.points
        s.fHits += p.hits
        s.fBets += p.hits + p.misses
      }
    } else if (g.status === 'finished') {
      g.teams.forEach((t, i) =>
        t.playerIds.forEach((id) => {
          const s = get(id)
          s.tGames++
          if (g.winnerTeam === i) s.tWins++
        }),
      )
    }
  }
  return m
}

export default function Players() {
  const db = useDB()
  const [name, setName] = useState('')
  const stats = useMemo(() => statsFor(db), [db])

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    addPlayer(name)
    setName('')
  }

  const ranked = [...db.players].sort((a, b) => (stats.get(b.id)?.fPoints ?? 0) - (stats.get(a.id)?.fPoints ?? 0))

  return (
    <div className="stack-lg">
      <div className="page-head">
        <h1>Jogadores</h1>
        <p className="muted">Perfis salvos neste aparelho, com as estatísticas de todas as partidas.</p>
      </div>

      <form className="add-row" onSubmit={add}>
        <input
          id="new-player"
          placeholder="Nome do jogador"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
          autoComplete="off"
        />
        <button className="btn primary" disabled={!name.trim()}>
          Adicionar
        </button>
      </form>

      {db.players.length === 0 ? (
        <Empty title="Nenhum jogador ainda">Adicione o pessoal da mesa: Gabe, Guto, Gui, Papis…</Empty>
      ) : (
        <div className="list">
          {ranked.map((p) => (
            <PlayerCard key={p.id} p={p} s={stats.get(p.id)} />
          ))}
        </div>
      )}

      <Backup />
    </div>
  )
}

function PlayerCard({ p, s }: { p: Player; s?: Stats }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(p.name)
  const [confirmDel, setConfirmDel] = useState(false)
  const rate = s && s.fBets ? Math.round((s.fHits / s.fBets) * 100) : null

  return (
    <div className="player-card">
      <div className="player-head">
        <Avatar p={p} size={40} />
        {editing ? (
          <form
            className="inline-edit"
            onSubmit={(e) => {
              e.preventDefault()
              if (draft.trim()) renamePlayer(p.id, draft)
              setEditing(false)
            }}
          >
            <input id={`rename-${p.id}`} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus maxLength={20} />
            <button className="btn small primary">Salvar</button>
          </form>
        ) : (
          <div className="player-name">{p.name}</div>
        )}
        {!editing ? (
          <div className="player-actions">
            <button className="btn ghost small" onClick={() => setEditing(true)}>
              Editar
            </button>
            {confirmDel ? (
              <>
                <button className="btn danger small" onClick={() => removePlayer(p.id)}>
                  Remover
                </button>
                <button className="btn ghost small" onClick={() => setConfirmDel(false)}>
                  Cancelar
                </button>
              </>
            ) : (
              <button className="btn ghost small" onClick={() => setConfirmDel(true)} aria-label={`Remover ${p.name}`}>
                ✕
              </button>
            )}
          </div>
        ) : null}
      </div>
      {editing ? (
        <div className="color-pick">
          {PLAYER_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={'swatch' + (c === p.color ? ' on' : '')}
              style={{ background: c }}
              onClick={() => recolorPlayer(p.id, c)}
              aria-label="Cor"
            />
          ))}
        </div>
      ) : null}
      <dl className="stat-grid">
        <div>
          <dt>Lasquinha</dt>
          <dd>
            {s?.fWins ?? 0}
            <small>/{s?.fGames ?? 0} vitórias</small>
          </dd>
        </div>
        <div>
          <dt>Pontos</dt>
          <dd className={(s?.fPoints ?? 0) < 0 ? 'neg' : ''}>{s?.fPoints ?? 0}</dd>
        </div>
        <div>
          <dt>Acertos</dt>
          <dd>{rate === null ? '—' : `${rate}%`}</dd>
        </div>
        <div>
          <dt>Truco</dt>
          <dd>
            {s?.tWins ?? 0}
            <small>/{s?.tGames ?? 0} vitórias</small>
          </dd>
        </div>
      </dl>
    </div>
  )
}

function Backup() {
  const db = useDB()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `placar-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importJson = async (f: File) => {
    try {
      const d = JSON.parse(await f.text())
      if (!isValidDB(d)) throw new Error()
      replaceDB(d)
      setMsg(`Backup restaurado: ${d.players.length} jogadores e ${d.games.length} partidas.`)
    } catch {
      setMsg('Esse arquivo não é um backup válido do Placar.')
    }
  }

  return (
    <section className="stack backup">
      <h2 className="label">Backup</h2>
      <p className="muted small">
        Os dados ficam no navegador deste aparelho. Exporte um arquivo para guardar ou levar para outro aparelho.
      </p>
      <div className="row">
        <button className="btn" onClick={exportJson}>
          Exportar backup
        </button>
        <button className="btn ghost" onClick={() => fileRef.current?.click()}>
          Importar backup
        </button>
        <input
          ref={fileRef}
          id="import-file"
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
        />
      </div>
      {msg ? <p className="small">{msg}</p> : null}
    </section>
  )
}
