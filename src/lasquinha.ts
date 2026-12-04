import type { LasquinhaGame, LasquinhaRound } from './store'

/** Baralho sem 8, 9, 10 e curingas */
export const DECK_SIZE = 40
export const POINTS_HIT = 10
export const POINTS_PER_MISS = 2

export type PState = {
  id: string
  name: string
  color: string
  seat: number
  lost: number
  lives: number | null
  points: number
  hits: number
  misses: number
  eliminated: boolean
  eliminatedAt: number | null
}

export function roundDelta(bet: number, made: number) {
  const diff = Math.abs(bet - made)
  return { diff, points: diff === 0 ? POINTS_HIT : -POINTS_PER_MISS * diff }
}

export function computeLasquinha(g: LasquinhaGame) {
  const map = new Map<string, PState>()
  g.players.forEach((p, i) =>
    map.set(p.id, {
      ...p,
      seat: i,
      lost: 0,
      lives: g.mode === 'vidas' ? g.startLives : null,
      points: 0,
      hits: 0,
      misses: 0,
      eliminated: false,
      eliminatedAt: null,
    }),
  )
  g.rounds.forEach((r, ri) => applyRound(map, g, r, ri))
  const players = [...map.values()]
  const alive = players.filter((p) => !p.eliminated)
  return { players, alive }
}

function applyRound(map: Map<string, PState>, g: LasquinhaGame, r: LasquinhaRound, ri: number) {
  for (const id of Object.keys(r.bets)) {
    const s = map.get(id)
    if (!s) continue
    const { diff, points } = roundDelta(r.bets[id], r.made[id] ?? 0)
    s.lost += diff
    s.points += points
    if (diff === 0) s.hits++
    else s.misses++
    if (s.lives !== null) {
      s.lives = g.startLives - s.lost
      if (s.lives <= 0 && !s.eliminated) {
        s.eliminated = true
        s.eliminatedAt = ri
      }
    }
  }
}

export function autoMaxCards(playerCount: number) {
  // uma carta fica para o vira
  return Math.max(1, Math.floor((DECK_SIZE - 1) / Math.max(1, playerCount)))
}

export function maxCardsFor(g: LasquinhaGame, playerCount: number) {
  const auto = autoMaxCards(playerCount)
  return g.maxCards ? Math.min(g.maxCards, auto) : auto
}

/** 1, 2, 3 … máximo, e volta para 1: 1, 2, 3 … máximo, 1, 2 … */
export function nextCards(g: LasquinhaGame, playerCount: number) {
  const max = maxCardsFor(g, playerCount)
  const n = g.rounds.length
  if (n === 0) return 1
  const last = g.rounds[n - 1].cards
  return last >= max ? 1 : last + 1
}

export function activeIds(g: LasquinhaGame, st: ReturnType<typeof computeLasquinha>) {
  return new Set(g.mode === 'vidas' ? st.alive.map((p) => p.id) : st.players.map((p) => p.id))
}

export function nextDealerId(g: LasquinhaGame, active: Set<string>) {
  const seats = g.players.map((p) => p.id)
  const n = g.rounds.length
  const start = n === 0 ? seats.indexOf(g.firstDealerId) : seats.indexOf(g.rounds[n - 1].dealerId) + 1
  for (let k = 0; k < seats.length; k++) {
    const id = seats[(start + k + seats.length) % seats.length]
    if (active.has(id)) return id
  }
  return seats[0]
}

/** Quem está à esquerda do carteador começa; o carteador palpita por último ("pé"). */
export function betOrder(g: LasquinhaGame, dealerId: string, active: Set<string>) {
  const seats = g.players.map((p) => p.id)
  const d = seats.indexOf(dealerId)
  const order: string[] = []
  for (let k = 1; k <= seats.length; k++) {
    const id = seats[(d + k) % seats.length]
    if (active.has(id)) order.push(id)
  }
  return order
}

/** Valor que o último a palpitar não pode pedir (soma não pode fechar o número de cartas). */
export function forbiddenBet(cards: number, bets: Record<string, number>, order: string[]) {
  const sumOthers = order.slice(0, -1).reduce((s, id) => s + (bets[id] ?? 0), 0)
  const v = cards - sumOthers
  return v >= 0 && v <= cards ? v : null
}

/** Com vidas, a partida acaba quando sobram 2 jogadores (ou 1, se começou com só 2). */
export function finalistsCount(g: LasquinhaGame) {
  return g.players.length > 2 ? 2 : 1
}

export function shouldEnd(g: LasquinhaGame, st: ReturnType<typeof computeLasquinha>) {
  return g.mode === 'vidas' && g.players.length > 1 && st.alive.length <= finalistsCount(g)
}

/** Maior pontuação vence; empate → desempate (maior primeiro); persistindo, vitória dividida. */
function bestBy<T extends PState>(pool: T[], tiebreak: (p: T) => number) {
  const top = Math.max(...pool.map((p) => p.points))
  const byPts = pool.filter((p) => p.points === top)
  const topTb = Math.max(...byPts.map(tiebreak))
  return byPts.filter((p) => tiebreak(p) === topTb).map((p) => p.id)
}

export function decideWinners(g: LasquinhaGame, st: ReturnType<typeof computeLasquinha>): string[] {
  if (g.mode === 'vidas') {
    // Quem sobrou disputa nos pontos. Se todos zeraram na mesma rodada,
    // disputam os eliminados daquela última rodada.
    let pool = st.alive
    if (pool.length === 0) {
      const lastOut = Math.max(...st.players.map((p) => p.eliminatedAt ?? -1))
      pool = st.players.filter((p) => p.eliminatedAt === lastOut)
    }
    if (pool.length === 1) return [pool[0].id]
    return bestBy(pool, (p) => p.lives ?? 0)
  }
  // Contagem: mais pontos vence; desempate pelo menor gap.
  return bestBy(st.players, (p) => -p.lost)
}

/**
 * Classificação:
 * vidas → vivos primeiro (por pontos, depois vidas), eliminados pela ordem de saída;
 * contagem → mais pontos, depois menor gap.
 */
export function ranking(g: LasquinhaGame, st: ReturnType<typeof computeLasquinha>) {
  return [...st.players].sort((a, b) => {
    if (g.mode === 'vidas') {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1
      if (a.eliminated && b.eliminated && a.eliminatedAt !== b.eliminatedAt)
        return (b.eliminatedAt ?? 0) - (a.eliminatedAt ?? 0)
      if (b.points !== a.points) return b.points - a.points
      return (b.lives ?? 0) - (a.lives ?? 0)
    }
    if (b.points !== a.points) return b.points - a.points
    return a.lost - b.lost
  })
}
