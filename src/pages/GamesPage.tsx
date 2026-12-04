import { lazy, Suspense, useCallback, useLayoutEffect, useRef } from 'react'
import { BrainCircuit, Box, Factory, Magnet, Scale, ScanLine, Sparkles, WandSparkles } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { usePageMeta } from '../lib/seo'

import '../styles/experiments.css'
import '../styles/games.css'

const TuringTestGame = lazy(() => import('../features/games/turingTest').then((module) => ({ default: module.TuringTestGame })))
const Gomoku3DGame = lazy(() => import('../features/games/gomoku3d').then((module) => ({ default: module.Gomoku3DGame })))
const ElectromagneticGuideGame = lazy(() => import('../features/games/electromagneticGuide/ElectromagneticGuideGame').then((module) => ({ default: module.ElectromagneticGuideGame })))
const CausalOrigamiGame = lazy(() => import('../features/games/causalOrigami/CausalOrigamiGame').then((module) => ({ default: module.CausalOrigamiGame })))
const OpticalDefenseGame = lazy(() => import('../features/games/opticalDefense').then((module) => ({ default: module.OpticalDefenseGame })))
const DevilsBalanceGame = lazy(() => import('../features/games/devilsBalance/DevilsBalanceGame').then((module) => ({ default: module.DevilsBalanceGame })))
const HatFactoryGame = lazy(() => import('../features/games/hatFactory').then((module) => ({ default: module.HatFactoryGame })))
const MagicEchoesGame = lazy(() => import('../features/games/magicEchoes/MagicEchoesGame').then((module) => ({ default: module.MagicEchoesGame })))

type GameId = 'turing' | 'gomoku-3d' | 'electromagnetic' | 'causal' | 'optical-defense' | 'devils-balance' | 'hat-factory' | 'magic-echoes'

const compactGames: readonly GameId[] = ['devils-balance', 'magic-echoes']

const games = [
  { id: 'turing' as const, number: '01', title: '图灵测试', subtitle: '图灵与冯诺依曼的神奇测试', icon: BrainCircuit },
  { id: 'gomoku-3d' as const, number: '02', title: '三维五子', subtitle: '建议电脑端游玩', icon: Box },
  { id: 'electromagnetic' as const, number: '03', title: '电磁指南', subtitle: '电场与洛伦兹力', icon: Magnet },
  { id: 'causal' as const, number: '04', title: '光路寻踪', subtitle: '镜片与棱镜', icon: Sparkles },
  { id: 'optical-defense' as const, number: '05', title: '光路塔防', subtitle: '几何光学实验台', icon: ScanLine },
  { id: 'devils-balance' as const, number: '06', title: '魔鬼天平', subtitle: '只看比较，不看数字', icon: Scale },
  { id: 'hat-factory' as const, number: '07', title: '帽子工厂', subtitle: '量头定制，概不退换', icon: Factory },
  { id: 'magic-echoes' as const, number: '08', title: '魔法回响', subtitle: '魔法、弹反与探索', icon: WandSparkles },
]

function resolveGame(value: string | null): GameId {
  return games.some(({ id }) => id === value) ? value as GameId : 'turing'
}

export default function GamesPage() {
  usePageMeta({
    title: '物理游戏 · 天津一中物理社 | TJYZ Physics',
    description: '八个互动科学游戏：图灵测试、三维五子、电磁指南、光路寻踪、光路塔防、魔鬼天平、帽子工厂与魔法回响。',
    path: '/games/',
  })
  const [searchParams, setSearchParams] = useSearchParams()
  const active = resolveGame(searchParams.get('game'))
  const compact = compactGames.includes(active)
  const stageRef = useRef<HTMLElement>(null)
  const gameToReveal = useRef<GameId | null>(null)

  const revealStage = useCallback(() => {
    stageRef.current?.focus({ preventScroll: true })
    stageRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])

  useLayoutEffect(() => {
    if (gameToReveal.current !== active) return
    gameToReveal.current = null
    revealStage()
  }, [active, revealStage])

  const selectGame = (game: GameId) => {
    const reveal = compactGames.includes(game) && window.matchMedia?.('(min-width: 1000px)').matches
    gameToReveal.current = reveal && game !== active ? game : null
    const next = new URLSearchParams(searchParams)
    next.set('game', game)
    setSearchParams(next, { replace: true })
    if (reveal && game === active) revealStage()
  }

  return (
    <main className={`experiments-page games-page page-pad${compact ? ' games-page--compact' : ''}`}>
      <header className="page-intro experiment-intro games-intro">
        <p>Games And Something Unbelievable</p>
        <h1>游戏科学</h1>
        <span>奇奇怪怪的小东西。</span>
      </header>

      <nav className="experiment-switcher game-switcher" aria-label="选择互动游戏">
        {games.map(({ id, number, title, subtitle, icon: Icon }) => (
          <button key={id} className={active === id ? 'is-active' : ''} onClick={() => selectGame(id)} aria-pressed={active === id}>
            <span>{number}</span><Icon aria-hidden="true" /><div><strong>{title}</strong><small>{subtitle}</small></div>
          </button>
        ))}
      </nav>

      <section ref={stageRef} tabIndex={-1} aria-label="游戏区域" className={`experiment-stage game-stage game-stage--${active}`}>
        <Suspense fallback={<div className="experiment-loading">正在装载游戏世界…</div>}>
          {active === 'turing' && <TuringTestGame />}
          {active === 'gomoku-3d' && <Gomoku3DGame />}
          {active === 'electromagnetic' && <ElectromagneticGuideGame />}
          {active === 'causal' && <CausalOrigamiGame />}
          {active === 'optical-defense' && <OpticalDefenseGame />}
          {active === 'devils-balance' && <DevilsBalanceGame />}
          {active === 'hat-factory' && <HatFactoryGame />}
          {active === 'magic-echoes' && <MagicEchoesGame />}
        </Suspense>
      </section>
    </main>
  )
}
