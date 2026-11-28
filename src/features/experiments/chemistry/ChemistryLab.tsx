import { useEffect, useId, useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { crystals } from './crystals'
import { subscript } from './geometry'
import { MaterialDirectory } from './MaterialDirectory'
import { molecules } from './molecules'
import { StructureWorkbench } from './StructureWorkbench'
import './chemistry.css'

const materials = [crystals[0], ...molecules, ...crystals.slice(1)]
const quickIds = ['quartz', 'water', 'carbon-dioxide', 'ethylene', 'propane', 'toluene']
const quickMaterials = quickIds.flatMap((id) => materials.filter((material) => material.id === id))
const motionQuery = '(prefers-reduced-motion: reduce)'

function useSavedToggle(key: string) {
  const [enabled, setEnabled] = useState(() => {
    try { return window.localStorage.getItem(key) === 'true' } catch { return false }
  })
  function toggle() {
    const next = !enabled
    setEnabled(next)
    try { window.localStorage.setItem(key, String(next)) } catch { /* Use the in-memory setting. */ }
  }
  return [enabled, toggle] as const
}

function DisplaySettings({ xray, highlightChiralCarbons, autoRotate, reducedMotion, onXray, onChiralCarbons, onAutoRotate }: {
  xray: boolean
  highlightChiralCarbons: boolean
  autoRotate: boolean
  reducedMotion: boolean
  onXray: () => void
  onChiralCarbons: () => void
  onAutoRotate: () => void
}) {
  const settingsId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  return (
    <div className="chem-settings"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          trigger.current?.focus()
        }
      }}>
      <button type="button" ref={trigger} className="chem-button chem-button--outline"
        aria-expanded={open} aria-controls={settingsId} onClick={() => setOpen((value) => !value)}>
        <SlidersHorizontal aria-hidden="true" /><span>显示设置</span>
      </button>
      {open && (
        <div className="chem-settings__panel" id={settingsId} role="group" aria-label="显示设置">
          <button type="button" className="chem-setting" role="switch" aria-checked={xray} onClick={onXray}>
            <span><strong>X 射线风格测角特效</strong><small>先播放黑白影像与蓝色波形，再显示模型计算的角度。</small></span>
            <i aria-hidden="true" />
          </button>
          <button type="button" className="chem-setting" role="switch" aria-checked={highlightChiralCarbons}
            aria-labelledby={`${settingsId}-chiral-label`} aria-describedby={`${settingsId}-chiral-description`}
            onClick={onChiralCarbons}>
            <span><strong id={`${settingsId}-chiral-label`}>手性碳高亮</strong>
              <small id={`${settingsId}-chiral-description`}>圈出连接四种不同基团的碳。可在目录搜索乳酸。</small></span>
            <i aria-hidden="true" />
          </button>
          <button type="button" className="chem-setting" role="switch" aria-checked={autoRotate && !reducedMotion}
            disabled={reducedMotion} onClick={onAutoRotate}>
            <span><strong>自动旋转</strong><small>{reducedMotion ? '系统已启用减少动态效果。' : '从不同方向连续观察结构。'}</small></span>
            <i aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

export function ChemistryLab() {
  const lab = useRef<HTMLElement>(null)
  const [selected, setSelected] = useState(materials[0].id)
  const [xray, toggleXray] = useSavedToggle('tjyz-chemistry-xray')
  const [highlightChiralCarbons, toggleChiralCarbons] = useSavedToggle('tjyz-chemistry-chiral-carbons')
  const [autoRotate, setAutoRotate] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia?.(motionQuery).matches ?? false)
  const material = materials.find(({ id }) => id === selected) ?? materials[0]

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => lab.current?.scrollIntoView?.({ block: 'start' }))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const motion = window.matchMedia?.(motionQuery)
    if (!motion) return
    const handle = ({ matches }: MediaQueryListEvent) => setReducedMotion(matches)
    motion.addEventListener('change', handle)
    return () => motion.removeEventListener('change', handle)
  }, [])

  return (
    <section ref={lab} className="chemistry-lab" aria-labelledby="chemistry-title">
      <header className="chem-header">
        <div>
          <h2 id="chemistry-title">钔解裂夫</h2>
          <p>化学可视化 · 高中分子与晶体结构</p>
        </div>
        <div className="chem-header__actions">
          <MaterialDirectory materials={materials} selected={material} onSelect={setSelected} />
          <DisplaySettings xray={xray} highlightChiralCarbons={highlightChiralCarbons} autoRotate={autoRotate}
            reducedMotion={reducedMotion} onXray={toggleXray} onChiralCarbons={toggleChiralCarbons}
            onAutoRotate={() => setAutoRotate((value) => !value)} />
        </div>
      </header>
      <nav className="chem-quick" aria-label="快速切换物质">
        {quickMaterials.map((item) => (
          <button type="button" key={item.id} aria-pressed={material.id === item.id} onClick={() => setSelected(item.id)}>
            <span>{subscript(item.formula)}</span><small>{item.name}</small>
          </button>
        ))}
      </nav>
      <StructureWorkbench key={material.id} material={material} xray={xray} autoRotate={autoRotate}
        highlightChiralCarbons={highlightChiralCarbons} reducedMotion={reducedMotion} onMaterial={setSelected} />
    </section>
  )
}
