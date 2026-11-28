import { lazy, Suspense, useRef } from 'react'
import { Atom, Boxes, CircleDot, FlaskConical, Gauge, Magnet, Mountain, Waves } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { usePageMeta } from '../lib/seo'
import '../styles/experiments.css'

const ThreeBodyLab = lazy(() => import('../features/experiments/threeBody/ThreeBodyLab').then((module) => ({ default: module.ThreeBodyLab })))
const CollisionLab = lazy(() => import('../features/experiments/collision/CollisionLab').then((module) => ({ default: module.CollisionLab })))
const ElectromagneticCanvas = lazy(() => import('../features/experiments/electromagneticCanvas/ElectromagneticCanvas').then((module) => ({ default: module.ElectromagneticCanvas })))
const WavePropagationLab = lazy(() => import('../features/experiments/wavePropagation/WavePropagationLab').then((module) => ({ default: module.WavePropagationLab })))
const PursuitLab = lazy(() => import('../features/experiments/pursuit/PursuitLab').then((module) => ({ default: module.PursuitLab })))
const ProjectileLab = lazy(() => import('../features/experiments/projectile/ProjectileLab').then((module) => ({ default: module.ProjectileLab })))
const PotentialFieldLab = lazy(() => import('../features/experiments/potentialField/PotentialFieldLab').then((module) => ({ default: module.PotentialFieldLab })))
const ChemistryLab = lazy(() => import('../features/experiments/chemistry/ChemistryLab').then((module) => ({ default: module.ChemistryLab })))

const experiments = [
  { id: 'three-body' as const, number: '01', title: '三体模拟器', subtitle: '引力与混沌', icon: Atom },
  { id: 'collision' as const, number: '02', title: '碰撞模拟器', subtitle: '动量传递', icon: Boxes },
  { id: 'wave' as const, number: '03', title: '波的传播', subtitle: '干涉与衍射', icon: Waves },
  { id: 'pursuit' as const, number: '04', title: '追及相遇', subtitle: '相对运动', icon: Gauge },
  { id: 'projectile' as const, number: '05', title: '平抛运动', subtitle: '运动的分解', icon: CircleDot },
  { id: 'potential' as const, number: '06', title: '电势曲面', subtitle: '点电荷与场强', icon: Mountain },
  { id: 'electromagnetic-canvas' as const, number: '07', title: '电磁画布', subtitle: '无界电磁实验室', icon: Magnet },
  { id: 'chemistry' as const, number: '08', title: '钔解裂夫', subtitle: '化学可视化', icon: FlaskConical },
]
type ExperimentId = typeof experiments[number]['id']

export default function ExperimentsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = searchParams.get('experiment')
  const active = experiments.find(({ id }) => id === requested)?.id ?? 'wave'
  const stage = useRef<HTMLElement>(null)
  usePageMeta({
    title: active === 'chemistry' ? '钔解裂夫 · 化学可视化 | 天津一中物理社' : '互动实验 · 天津一中物理社 | TJYZ Physics',
    description: active === 'chemistry'
      ? '旋转观察高中常见分子和晶体的三维结构，读取杂化、VSEPR 构型与键角，观察石墨六元环、镁六方堆积，并逐个计算二氧化硅的 Si–O 键。'
      : '天津一中物理社的八个浏览器互动实验，涵盖运动、波动、电磁场和分子晶体结构。',
    path: '/experiments/',
  })

  function selectExperiment(id: ExperimentId) {
    if (id === active) {
      if (id === 'chemistry') stage.current?.scrollIntoView?.({ block: 'start' })
      return
    }
    const params = new URLSearchParams(searchParams)
    params.set('experiment', id)
    setSearchParams(params, { replace: true })
  }

  return (
    <main className={`experiments-page page-pad${active === 'chemistry' ? ' experiments-page--chemistry' : ''}`}>
      <header className="page-intro experiment-intro">
        <p>INTERACTIVE LABORATORY</p><h1>Sci-Hub</h1>
        <span>有意思的科学小游戏。</span>
      </header>
      <nav className="experiment-switcher" aria-label="选择互动实验">
        {experiments.map(({ id, number, title, subtitle, icon: Icon }) => (
          <button type="button" key={id} className={active === id ? 'is-active' : ''} onClick={() => selectExperiment(id)} aria-pressed={active === id}>
            <span>{number}</span><Icon aria-hidden="true" /><div><strong>{title}</strong><small>{subtitle}</small></div>
          </button>
        ))}
      </nav>
      <section ref={stage} className={`experiment-stage experiment-stage--${active}`}>
        <Suspense fallback={<div className="experiment-loading">正在校准实验仪器…</div>}>
          {active === 'three-body' && <ThreeBodyLab />}
          {active === 'collision' && <CollisionLab />}
          {active === 'wave' && <WavePropagationLab />}
          {active === 'pursuit' && <PursuitLab />}
          {active === 'projectile' && <ProjectileLab />}
          {active === 'potential' && <PotentialFieldLab />}
          {active === 'electromagnetic-canvas' && <ElectromagneticCanvas />}
          {active === 'chemistry' && <ChemistryLab />}
        </Suspense>
      </section>
      <p className="experiment-safety">数值模拟用于探索与演示；它简化了真实世界中的部分条件。</p>
    </main>
  )
}
