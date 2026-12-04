import { useEffect, useState } from 'react'
import Home from './screens/Home'
import Players from './screens/Players'
import History from './screens/History'
import NewLasquinha from './screens/NewLasquinha'
import NewTruco from './screens/NewTruco'
import LasquinhaScreen from './screens/LasquinhaScreen'
import TrucoScreen from './screens/TrucoScreen'
import { useDB } from './store'
import { Empty } from './ui'

function useHash() {
  const [hash, setHash] = useState(() => location.hash.slice(1) || '/')
  useEffect(() => {
    const on = () => {
      setHash(location.hash.slice(1) || '/')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

const NAV = [
  { href: '#/', path: '/', label: 'Início', icon: '◆' },
  { href: '#/jogadores', path: '/jogadores', label: 'Jogadores', icon: '●' },
  { href: '#/historico', path: '/historico', label: 'Histórico', icon: '▤' },
]

export default function App() {
  const path = useHash()
  const db = useDB()

  let screen
  if (path === '/') screen = <Home />
  else if (path === '/jogadores') screen = <Players />
  else if (path === '/historico') screen = <History />
  else if (path === '/nova/lasquinha') screen = <NewLasquinha />
  else if (path === '/nova/truco') screen = <NewTruco />
  else if (path.startsWith('/partida/')) {
    const id = path.split('/')[2]
    const g = db.games.find((x) => x.id === id)
    if (!g) screen = <Empty title="Partida não encontrada">Ela pode ter sido apagada.</Empty>
    else if (g.kind === 'lasquinha') screen = <LasquinhaScreen game={g} />
    else screen = <TrucoScreen game={g} />
  } else screen = <Empty title="Página não encontrada" />

  const section = path.startsWith('/jogadores') ? '/jogadores' : path.startsWith('/historico') ? '/historico' : '/'

  return (
    <div className="shell">
      <header className="topbar">
        <a href="#/" className="brand">
          <span className="brand-mark">♠</span> Placar da Mesa
        </a>
      </header>
      <main className="content">{screen}</main>
      <nav className="bottom-nav">
        {NAV.map((n) => (
          <a key={n.path} href={n.href} className={section === n.path ? 'on' : ''}>
            <span className="nav-icon">{n.icon}</span>
            {n.label}
          </a>
        ))}
      </nav>
    </div>
  )
}
