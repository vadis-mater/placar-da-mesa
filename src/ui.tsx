import type { ReactNode } from 'react'
import type { Game, PlayerRef } from './store'

export function go(path: string) {
  location.hash = path
}

export function Dot({ color }: { color: string }) {
  return <span className="dot" style={{ background: color }} />
}

export function Avatar({ p, size = 32 }: { p: PlayerRef; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ background: p.color, width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {p.name.slice(0, 1).toUpperCase()}
    </span>
  )
}

export function Stepper({
  value,
  min = 0,
  max = 99,
  onChange,
  disabledValue,
  label,
}: {
  value: number
  min?: number
  max?: number
  onChange: (v: number) => void
  disabledValue?: number | null
  label?: string
}) {
  const bad = disabledValue != null && value === disabledValue
  return (
    <div className={'stepper' + (bad ? ' is-bad' : '')} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Diminuir">
        −
      </button>
      <output>{value}</output>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Aumentar">
        +
      </button>
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function formatDate(ts: number) {
  return new Date(ts).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function gameTitle(g: Game) {
  return g.kind === 'lasquinha' ? 'Lasquinha' : 'Truco'
}

export function gameSubtitle(g: Game) {
  if (g.kind === 'lasquinha') {
    const mode = g.mode === 'vidas' ? `${g.startLives} vidas` : 'contagem'
    return `${g.players.length} jogadores · ${mode} · ${g.rounds.length} rodadas`
  }
  return `${g.teams[0].name} × ${g.teams[1].name}`
}

export function winnerText(g: Game) {
  if (g.status !== 'finished') return null
  if (g.kind === 'lasquinha') {
    const names = g.players.filter((p) => g.winnerIds?.includes(p.id)).map((p) => p.name)
    return names.length ? names.join(' e ') : null
  }
  return g.winnerTeam != null ? g.teams[g.winnerTeam].name : null
}

export function GameRow({ g }: { g: Game }) {
  const winner = winnerText(g)
  return (
    <a className="game-row" href={`#/partida/${g.id}`}>
      <span className={'suit-badge ' + g.kind}>{g.kind === 'lasquinha' ? '♠' : '♦'}</span>
      <span className="game-row-main">
        <span className="game-row-title">
          {gameTitle(g)}
          {g.status === 'active' ? <span className="chip live">em andamento</span> : null}
        </span>
        <span className="muted small">{gameSubtitle(g)}</span>
      </span>
      <span className="game-row-side">
        {winner ? <span className="winner-name">🏆 {winner}</span> : null}
        <span className="muted small">{formatDate(g.createdAt)}</span>
      </span>
    </a>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children ? <p className="muted">{children}</p> : null}
    </div>
  )
}
