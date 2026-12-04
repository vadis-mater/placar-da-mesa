import { useSyncExternalStore } from 'react'

export type Player = { id: string; name: string; color: string; createdAt: number }
export type PlayerRef = { id: string; name: string; color: string }

export type LasquinhaRound = {
  cards: number
  dealerId: string
  bets: Record<string, number>
  made: Record<string, number>
  /** vazas anuladas (cartas iguais se anulam e ninguém leva) */
  ties?: number
}

export type LasquinhaDraft = {
  cards: number
  phase: 'bets' | 'made'
  bets: Record<string, number>
  made: Record<string, number>
  ties?: number
}

export type LasquinhaGame = {
  id: string
  kind: 'lasquinha'
  createdAt: number
  finishedAt?: number
  mode: 'vidas' | 'contagem'
  startLives: number
  /** limite de cartas por jogador escolhido no início (null = automático) */
  maxCards: number | null
  players: PlayerRef[] // ordem dos assentos
  firstDealerId: string
  rounds: LasquinhaRound[]
  draft?: LasquinhaDraft
  status: 'active' | 'finished'
  winnerIds?: string[]
}

export type TrucoTeam = { name: string; playerIds: string[] }

export type TrucoGame = {
  id: string
  kind: 'truco'
  createdAt: number
  finishedAt?: number
  target: number
  teams: [TrucoTeam, TrucoTeam]
  players: PlayerRef[]
  events: { team: 0 | 1; points: number; at: number }[]
  status: 'active' | 'finished'
  winnerTeam?: 0 | 1
}

export type Game = LasquinhaGame | TrucoGame

export type DB = { version: 1; players: Player[]; games: Game[] }

const KEY = 'placar-da-mesa:v1'

export const PLAYER_COLORS = [
  '#f0b64a', '#5ab0f2', '#ef6f6c', '#5fd39a',
  '#b58cf2', '#f28cc8', '#4fd1d9', '#e8925a',
]

function emptyDB(): DB {
  return { version: 1, players: [], games: [] }
}

export function isValidDB(d: unknown): d is DB {
  const x = d as DB
  return !!x && Array.isArray(x.players) && Array.isArray(x.games)
}

/** O jogo se chamava "fodinha": converte partidas salvas e backups antigos. */
export function normalizeDB(d: DB): DB {
  return {
    ...d,
    games: d.games.map((g) => ((g.kind as string) === 'fodinha' ? { ...g, kind: 'lasquinha' } : g)) as Game[],
  }
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const d = JSON.parse(raw)
      if (isValidDB(d)) return normalizeDB(d)
    }
  } catch {
    /* sem armazenamento disponível */
  }
  return emptyDB()
}

let state: DB = load()
const listeners = new Set<() => void>()

export function setDB(updater: (db: DB) => DB) {
  state = updater(state)
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* ignora */
  }
  listeners.forEach((l) => l())
}

export function useDB(): DB {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

export function getDB() {
  return state
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function updateGame<T extends Game>(id: string, fn: (g: T) => T) {
  setDB((db) => ({ ...db, games: db.games.map((g) => (g.id === id ? fn(g as T) : g)) }))
}

export function addGame(g: Game) {
  setDB((db) => ({ ...db, games: [...db.games, g] }))
}

export function deleteGame(id: string) {
  setDB((db) => ({ ...db, games: db.games.filter((g) => g.id !== id) }))
}

export function addPlayer(name: string): Player {
  const db = getDB()
  const used = new Set(db.players.map((p) => p.color))
  const color = PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[db.players.length % PLAYER_COLORS.length]
  const p: Player = { id: uid(), name: name.trim(), color, createdAt: Date.now() }
  setDB((d) => ({ ...d, players: [...d.players, p] }))
  return p
}

export function renamePlayer(id: string, name: string) {
  setDB((db) => ({
    ...db,
    players: db.players.map((p) => (p.id === id ? { ...p, name: name.trim() } : p)),
    // mantém o nome atualizado nas partidas antigas também
    games: db.games.map((g) => ({
      ...g,
      players: g.players.map((p) => (p.id === id ? { ...p, name: name.trim() } : p)),
    })) as Game[],
  }))
}

export function recolorPlayer(id: string, color: string) {
  setDB((db) => ({
    ...db,
    players: db.players.map((p) => (p.id === id ? { ...p, color } : p)),
    games: db.games.map((g) => ({
      ...g,
      players: g.players.map((p) => (p.id === id ? { ...p, color } : p)),
    })) as Game[],
  }))
}

export function removePlayer(id: string) {
  // as partidas antigas guardam uma cópia do nome, então o histórico continua intacto
  setDB((db) => ({ ...db, players: db.players.filter((p) => p.id !== id) }))
}

export function replaceDB(d: DB) {
  setDB(() => normalizeDB(d))
}
