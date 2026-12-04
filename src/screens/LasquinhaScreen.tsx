import { useMemo, useState } from 'react'
import {
  POINTS_HIT,
  POINTS_PER_MISS,
  activeIds,
  betOrder,
  computeLasquinha,
  decideWinners,
  finalistsCount,
  forbiddenBet,
  maxCardsFor,
  nextCards,
  nextDealerId,
  ranking,
  roundDelta,
  shouldEnd,
  type PState,
} from '../lasquinha'
import { addGame, deleteGame, uid, updateGame, type LasquinhaDraft, type LasquinhaGame } from '../store'
import { Avatar, Stepper, formatDate, go } from '../ui'

const zeros = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 0]))

export default function LasquinhaScreen({ game: g }: { game: LasquinhaGame }) {
  const st = useMemo(() => computeLasquinha(g), [g])
  const active = activeIds(g, st)
  const finished = g.status === 'finished'
  const dealerId = nextDealerId(g, active)
  const order = betOrder(g, dealerId, active)
  const lastRound = g.rounds[g.rounds.length - 1]

  const ranked = ranking(g, st)
  const [confirm, setConfirmState] = useState<ConfirmKind>(null)
  const setConfirm = (c: ConfirmKind) => {
    setConfirmState(c)
    if (c) requestAnimationFrame(() => document.getElementById('confirm-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <a href="#/" className="back">
          ← Início
        </a>
        <div className="row-between wrap">
          <h1>Lasquinha</h1>
          {!finished && g.rounds.length > 0 ? (
            <button className="btn small" onClick={() => setConfirm('finish')}>
              Encerrar partida
            </button>
          ) : null}
        </div>
        <span className="muted small">
          {g.mode === 'vidas' ? `${g.startLives} vidas` : 'Sem vidas · vale a pontuação'} · {formatDate(g.createdAt)}
        </span>
      </div>

      {finished ? <FinishedBanner g={g} st={st.players} /> : null}

      <section className="stack">
        <h2 className="label">{finished ? 'Classificação final' : 'Placar'}</h2>
        <div className="scoreboard">
          {ranked.map((p, i) => (
            <ScoreRow
              key={p.id}
              p={p}
              pos={i + 1}
              g={g}
              isDealer={!finished && p.id === dealerId}
              last={lastRound && p.id in lastRound.bets ? roundDelta(lastRound.bets[p.id], lastRound.made[p.id] ?? 0) : null}
            />
          ))}
        </div>
        <p className="muted small">
          Acertou o palpite: +{POINTS_HIT} pts. Errou: −{POINTS_PER_MISS} pts por vaza de diferença.{' '}
          {g.mode === 'vidas'
            ? finalistsCount(g) === 2
              ? 'Quando sobrarem 2 jogadores a partida acaba, e ganha quem tiver mais pontos.'
              : 'Ganha quem sobrar.'
            : 'Ganha quem tiver mais pontos quando vocês encerrarem.'}
        </p>
      </section>

      {!finished ? <RoundPanel g={g} order={order} dealerId={dealerId} activeCount={active.size} /> : null}

      {g.rounds.length > 0 ? <RoundsTable g={g} /> : null}

      <GameActions g={g} st={st} confirm={confirm} setConfirm={setConfirm} />
    </div>
  )
}

function Lives({ lives, start }: { lives: number; start: number }) {
  if (start > 12) {
    return (
      <span className="lives-num">
        <span className="heart">♥</span> {Math.max(lives, 0)}
      </span>
    )
  }
  return (
    <span className="pips" aria-label={`${Math.max(lives, 0)} vidas`}>
      {Array.from({ length: start }, (_, i) => (
        <span key={i} className={'pip' + (i < lives ? ' on' : '')} />
      ))}
    </span>
  )
}

function ScoreRow({
  p,
  pos,
  g,
  isDealer,
  last,
}: {
  p: PState
  pos: number
  g: LasquinhaGame
  isDealer: boolean
  last: { diff: number; points: number } | null
}) {
  const winner = g.winnerIds?.includes(p.id)
  return (
    <div className={'score-row' + (p.eliminated ? ' out' : '') + (winner ? ' win' : '')}>
      <span className="pos">{winner ? '🏆' : pos}</span>
      <Avatar p={p} size={34} />
      <span className="score-name">
        <span className="name-line">
          {p.name}
          {isDealer ? <span className="chip dealer">dá as cartas</span> : null}
          {p.eliminated ? <span className="chip out">eliminado</span> : null}
        </span>
        {g.mode === 'vidas' ? (
          <Lives lives={p.lives ?? 0} start={g.startLives} />
        ) : (
          <span className="muted small">
            {p.hits} acertos · {p.misses} erros
          </span>
        )}
      </span>
      {last ? (
        <span className={'delta ' + (last.diff === 0 ? 'good' : 'bad')} title="Última rodada">
          {last.diff === 0 ? '✓' : `−${last.diff}`}
        </span>
      ) : (
        <span />
      )}
      <span className="score-nums">
        {g.mode === 'contagem' ? (
          <>
            <span className={'big-num' + (p.points < 0 ? ' neg' : '')}>
              {p.points}
              <small>pts</small>
            </span>
            <span className="pts">gap {p.lost}</span>
          </>
        ) : (
          <>
            <span className="big-num">
              {Math.max(p.lives ?? 0, 0)}
              <small>vidas</small>
            </span>
            <span className={'pts' + (p.points < 0 ? ' neg' : '')}>{p.points} pts</span>
          </>
        )}
      </span>
    </div>
  )
}

function RoundPanel({
  g,
  order,
  dealerId,
  activeCount,
}: {
  g: LasquinhaGame
  order: string[]
  dealerId: string
  activeCount: number
}) {
  const maxC = maxCardsFor(g, activeCount)
  const draft: LasquinhaDraft = g.draft ?? {
    cards: nextCards(g, activeCount),
    phase: 'bets',
    bets: zeros(order),
    made: zeros(order),
  }
  const byId = new Map(g.players.map((p) => [p.id, p]))
  const dealer = byId.get(dealerId)!
  const roundN = g.rounds.length + 1
  const { cards } = draft

  const save = (d: LasquinhaDraft) => updateGame<LasquinhaGame>(g.id, (x) => ({ ...x, draft: d }))

  const setCards = (c: number) => {
    const clamp = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.min(v, c)]))
    save({ ...draft, cards: c, bets: clamp(draft.bets), made: clamp(draft.made) })
  }

  const forbidden = forbiddenBet(cards, draft.bets, order)
  const betSum = order.reduce((s, id) => s + (draft.bets[id] ?? 0), 0)
  const dealerBad = forbidden !== null && draft.bets[dealerId] === forbidden
  const ties = draft.ties ?? 0
  // vazas que alguém levou + vazas anuladas por empate precisam fechar o número de cartas
  const madeSum = order.reduce((s, id) => s + (draft.made[id] ?? 0), 0) + ties

  const commit = () => {
    const round = { cards, dealerId, bets: { ...draft.bets }, made: { ...draft.made }, ...(ties ? { ties } : {}) }
    updateGame<LasquinhaGame>(g.id, (x) => {
      const nx: LasquinhaGame = { ...x, rounds: [...x.rounds, round], draft: undefined }
      const s = computeLasquinha(nx)
      if (shouldEnd(nx, s)) return { ...nx, status: 'finished', finishedAt: Date.now(), winnerIds: decideWinners(nx, s) }
      return nx
    })
  }

  return (
    <section className="panel round-panel stack">
      <div className="row-between wrap">
        <div>
          <div className="round-title">
            Rodada {roundN} · {cards} {cards === 1 ? 'carta' : 'cartas'}
          </div>
          <div className="muted small">
            <strong className="fg">{dealer.name}</strong> dá as cartas e palpita por último
          </div>
        </div>
        {draft.phase === 'bets' ? (
          <div className="cards-adjust">
            <span className="muted small">Cartas</span>
            <Stepper value={cards} min={1} max={maxC} onChange={setCards} label="Cartas da rodada" />
          </div>
        ) : null}
      </div>

      {cards === 1 && draft.phase === 'bets' ? (
        <div className="callout testa">
          <strong>Rodada da testa:</strong> ninguém olha a própria carta. Cada um põe a carta na testa e palpita
          olhando as dos outros e o vira.
        </div>
      ) : null}

      <div className="steps">
        <span className={draft.phase === 'bets' ? 'on' : 'done'}>1. Palpites</span>
        <span className={draft.phase === 'made' ? 'on' : ''}>2. Vazas feitas</span>
      </div>

      {draft.phase === 'bets' ? (
        <>
          <ul className="entry-list">
            {order.map((id, i) => {
              const p = byId.get(id)!
              const isLast = i === order.length - 1
              return (
                <li key={id} className={'entry' + (isLast ? ' last' : '')}>
                  <span className="entry-n">{i + 1}º</span>
                  <Avatar p={p} size={28} />
                  <span className="entry-name">
                    {p.name}
                    {isLast && forbidden !== null ? (
                      <span className={'small block ' + (dealerBad ? 'bad-text' : 'muted')}>
                        Pé: não pode pedir {forbidden}
                      </span>
                    ) : null}
                  </span>
                  <Stepper
                    value={draft.bets[id] ?? 0}
                    max={cards}
                    disabledValue={isLast ? forbidden : null}
                    onChange={(v) => save({ ...draft, bets: { ...draft.bets, [id]: v } })}
                    label={`Palpite de ${p.name}`}
                  />
                </li>
              )
            })}
          </ul>
          <div className="row-between sum-line">
            <span className="muted">
              Soma dos palpites: <strong className="fg">{betSum}</strong> de {cards}
            </span>
            <button
              className="btn primary"
              disabled={dealerBad}
              onClick={() => save({ ...draft, phase: 'made', made: zeros(order), ties: 0 })}
            >
              {dealerBad ? `${dealer.name} não pode pedir ${forbidden}` : 'Confirmar palpites'}
            </button>
          </div>
        </>
      ) : (
        <>
          <ul className="entry-list">
            {order.map((id) => {
              const p = byId.get(id)!
              const bet = draft.bets[id] ?? 0
              const made = draft.made[id] ?? 0
              const hit = bet === made
              return (
                <li key={id} className="entry">
                  <Avatar p={p} size={28} />
                  <span className="entry-name">
                    {p.name}
                    <span className="muted small block">pediu {bet}</span>
                  </span>
                  <span className={'hit-mark ' + (hit ? 'good' : 'bad')}>{hit ? '✓' : `−${Math.abs(bet - made)}`}</span>
                  <Stepper
                    value={made}
                    max={cards}
                    onChange={(v) => save({ ...draft, made: { ...draft.made, [id]: v } })}
                    label={`Vazas de ${p.name}`}
                  />
                </li>
              )
            })}
            <li className="entry tie">
              <span className="tie-icon" aria-hidden>
                =
              </span>
              <span className="entry-name">
                Empate
                <span className="muted small block">cartas iguais se anulam, ninguém leva a vaza</span>
              </span>
              <Stepper
                value={ties}
                max={cards}
                onChange={(v) => save({ ...draft, ties: v })}
                label="Vazas empatadas"
              />
            </li>
          </ul>
          <div className="row-between sum-line wrap">
            <span className={madeSum === cards ? 'muted' : 'bad-text'}>
              Vazas: <strong>{madeSum}</strong> de {cards}
              {ties ? ` (${ties} ${ties === 1 ? 'empate' : 'empates'})` : ''}
              {madeSum < cards ? ` · faltam ${cards - madeSum}` : madeSum > cards ? ` · ${madeSum - cards} a mais` : ''}
            </span>
            <span className="row">
              <button className="btn ghost" onClick={() => save({ ...draft, phase: 'bets' })}>
                Voltar
              </button>
              <button className="btn primary" disabled={madeSum !== cards} onClick={commit}>
                Fechar rodada
              </button>
            </span>
          </div>
        </>
      )}
    </section>
  )
}

function RoundsTable({ g }: { g: LasquinhaGame }) {
  const rows = g.rounds.map((r, i) => ({ r, n: i + 1 })).reverse()
  const byId = new Map(g.players.map((p) => [p.id, p]))
  return (
    <section className="stack">
      <h2 className="label">Rodadas</h2>
      <div className="table-wrap">
        <table className="rounds">
          <thead>
            <tr>
              <th>#</th>
              <th>Cartas</th>
              {g.players.map((p) => (
                <th key={p.id}>
                  <span className="th-player">
                    <Avatar p={p} size={20} />
                    {p.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ r, n }) => (
              <tr key={n}>
                <td className="muted">{n}</td>
                <td>
                  {r.cards}
                  {r.ties ? <span className="tie-tag"> ={r.ties}</span> : null}
                  <span className="muted small"> · {byId.get(r.dealerId)?.name.slice(0, 6)}</span>
                </td>
                {g.players.map((p) => {
                  if (!(p.id in r.bets)) return <td key={p.id} className="muted">—</td>
                  const b = r.bets[p.id]
                  const m = r.made[p.id] ?? 0
                  const diff = Math.abs(b - m)
                  return (
                    <td key={p.id} className={diff === 0 ? 'cell-hit' : 'cell-miss'}>
                      {b}/{m}
                      {diff ? <span className="cell-diff"> −{diff}</span> : null}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Cada célula mostra palpite / vazas feitas. “=1” ao lado das cartas indica vazas que empataram.</p>
    </section>
  )
}

function FinishedBanner({ g, st }: { g: LasquinhaGame; st: PState[] }) {
  const winners = st.filter((p) => g.winnerIds?.includes(p.id))
  const names = winners.map((p) => p.name).join(' e ')
  const w = winners[0]
  const detail =
    g.mode === 'contagem'
      ? `${w?.points ?? 0} pontos · gap ${w?.lost ?? 0}`
      : w && !w.eliminated
        ? `${w.points} pontos · terminou com ${Math.max(w.lives ?? 0, 0)} ${w.lives === 1 ? 'vida' : 'vidas'}`
        : `${w?.points ?? 0} pontos · todos zeraram na última rodada`
  return (
    <section className="banner">
      <div className="banner-trophy">🏆</div>
      <div>
        <div className="banner-title">
          {names} {winners.length > 1 ? 'venceram (empate)' : 'venceu'}
        </div>
        <div className="muted small">
          {detail} · {g.rounds.length} rodadas
        </div>
      </div>
    </section>
  )
}

type ConfirmKind = null | 'finish' | 'undo' | 'delete'

function GameActions({
  g,
  st,
  confirm,
  setConfirm,
}: {
  g: LasquinhaGame
  st: ReturnType<typeof computeLasquinha>
  confirm: ConfirmKind
  setConfirm: (c: ConfirmKind) => void
}) {
  const finished = g.status === 'finished'

  const undo = () => {
    updateGame<LasquinhaGame>(g.id, (x) => {
      const last = x.rounds[x.rounds.length - 1]
      if (!last) return x
      return {
        ...x,
        rounds: x.rounds.slice(0, -1),
        draft: { cards: last.cards, phase: 'made', bets: last.bets, made: last.made, ties: last.ties ?? 0 },
        status: 'active',
        finishedAt: undefined,
        winnerIds: undefined,
      }
    })
    setConfirm(null)
  }

  const finish = () => {
    updateGame<LasquinhaGame>(g.id, (x) => ({
      ...x,
      status: 'finished',
      finishedAt: Date.now(),
      draft: undefined,
      winnerIds: decideWinners(x, st),
    }))
    setConfirm(null)
  }

  const rematch = () => {
    const seats = g.players.map((p) => p.id)
    const nextDealer = seats[(seats.indexOf(g.firstDealerId) + 1) % seats.length]
    const ng: LasquinhaGame = {
      ...g,
      id: uid(),
      createdAt: Date.now(),
      finishedAt: undefined,
      rounds: [],
      draft: undefined,
      status: 'active',
      winnerIds: undefined,
      firstDealerId: nextDealer,
    }
    addGame(ng)
    go(`/partida/${ng.id}`)
  }

  if (confirm) {
    const text = {
      finish:
        g.mode === 'vidas'
          ? 'Encerrar agora? Entre quem ainda tem vidas, ganha quem tiver mais pontos.'
          : 'Encerrar agora? Ganha quem tiver mais pontos (empate: menor gap).',
      undo: 'Desfazer a última rodada? Ela volta para a etapa de vazas para você corrigir.',
      delete: 'Apagar esta partida do histórico? Não dá para desfazer.',
    }[confirm]
    const action = { finish, undo, delete: () => (deleteGame(g.id), go('/historico')) }[confirm]
    return (
      <div className="confirm-box" id="confirm-box">
        <p>{text}</p>
        <div className="row">
          <button className={'btn ' + (confirm === 'delete' ? 'danger' : 'primary')} onClick={action}>
            {confirm === 'finish' ? 'Encerrar' : confirm === 'undo' ? 'Desfazer' : 'Apagar'}
          </button>
          <button className="btn ghost" onClick={() => setConfirm(null)}>
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="row wrap actions">
      {finished ? (
        <button className="btn primary" onClick={rematch}>
          Jogar de novo com a mesma mesa
        </button>
      ) : g.rounds.length > 0 ? (
        <button className="btn" onClick={() => setConfirm('finish')}>
          Encerrar partida
        </button>
      ) : null}
      {g.rounds.length > 0 ? (
        <button className="btn ghost" onClick={() => setConfirm('undo')}>
          Desfazer última rodada
        </button>
      ) : null}
      <button className="btn ghost danger-text" onClick={() => setConfirm('delete')}>
        Apagar partida
      </button>
    </div>
  )
}
