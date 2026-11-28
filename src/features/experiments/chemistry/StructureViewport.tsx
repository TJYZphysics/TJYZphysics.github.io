import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownToLine, Minus, Plus, RotateCcw, Tag } from 'lucide-react'
import { useThemeMode } from '../../../lib/theme'
import { elementAppearance, type RenderModel } from './renderModel'
import type { AngleReadout } from './structureAnalysis'
import { chiralCarbonColors, createStructureScene, type StructureScene } from './structureScene'
import type { Point3 } from './types'

export const XRAY_DURATION = 860

function XrayWave() {
  const ref = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const canvas = ref.current
    const paint = canvas?.getContext('2d')
    if (!canvas || !paint) return

    const { clientWidth: width, clientHeight: height } = canvas
    const resolution = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = width * resolution
    canvas.height = height * resolution
    paint.scale(resolution, resolution)

    const start = performance.now()
    const mid = height * .49
    const amplitude = Math.min(22, height * .062)
    const wavelength = Math.min(78, width * .17)
    let frame = 0

    function draw(now: number) {
      if (!paint) return
      const progress = Math.min(1, (now - start) / XRAY_DURATION)
      const front = width * (progress * 1.46 - .11)
      const tail = front - width * .58
      paint.clearRect(0, 0, width, height)

      const blue = paint.createLinearGradient(tail, 0, front, 0)
      blue.addColorStop(0, 'rgba(56, 123, 255, 0)')
      blue.addColorStop(.7, 'rgba(69, 147, 250, .74)')
      blue.addColorStop(1, '#8ecbff')
      paint.strokeStyle = blue
      paint.lineWidth = 2.6
      paint.shadowColor = '#2679ff'
      paint.shadowBlur = 13
      paint.beginPath()
      for (let x = Math.max(0, tail); x <= Math.min(width, front); x += 2) {
        const phase = (x - front) * Math.PI * 2 / wavelength
        const envelope = Math.min(1, (front - x) / 16)
        paint.lineTo(x, mid + Math.sin(phase) * amplitude * envelope)
      }
      paint.stroke()

      if (progress < 1) frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])

  return <canvas ref={ref} className="chem-xray-wave" aria-hidden="true" />
}

interface ViewportProps {
  model: RenderModel
  context: boolean
  autoRotate: boolean
  angle: AngleReadout | null
  sweep: number | null
  note?: string
  guideLabel?: string
  chiralCarbonCount?: number
  onAtom: (index: number | null, offset?: Point3) => void
}

export function StructureViewport({ model, context, autoRotate, angle, sweep, note, guideLabel, chiralCarbonCount, onAtom }: ViewportProps) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<StructureScene | null>(null)
  const atomAction = useRef(onAtom)
  const [showLabels, setShowLabels] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const theme = useThemeMode()

  useLayoutEffect(() => { atomAction.current = onAtom }, [onAtom])

  useLayoutEffect(() => {
    if (!host.current) return
    let viewer: StructureScene
    try {
      viewer = createStructureScene(host.current, (index, offset) => atomAction.current(index, offset), () => setFailed(true))
    } catch {
      setFailed(true)
      return
    }
    scene.current = viewer
    return () => {
      scene.current = null
      viewer.dispose()
    }
  }, [attempt])

  useLayoutEffect(() => {
    scene.current?.setModel(model, context, showLabels, theme, angle)
  }, [model, context, showLabels, theme, angle, attempt])
  useLayoutEffect(() => { scene.current?.reset() }, [attempt, model.view])
  useLayoutEffect(() => { scene.current?.setAutoRotate(autoRotate && !failed && sweep === null) }, [autoRotate, attempt, failed, sweep])

  const elements = [...new Map(model.atoms.filter((atom) => !atom.ghost).map(({ element, legend, color }) => [
    legend ?? element, { label: legend ?? element, name: legend ?? elementAppearance[element].name,
      color: color ?? elementAppearance[element].color },
  ])).values()]
  const guides = model.bonds.some((bond) => bond.guide)
  const scanning = sweep !== null && !failed

  return (
    <>
      <div className={`chem-viewport${scanning ? ' is-scanning' : ''}`}>
        <div ref={host} className="chem-viewport__scene" hidden={failed} />
        {scanning && <XrayWave key={sweep} />}
        {scanning && <span className="chem-viewport__reading" role="status">读取键角中</span>}
        {note && <span className="chem-viewport__context">{note}</span>}
        {failed && (
          <div className="chem-viewport__fallback">
            <p>三维视图暂时无法启动，结构读数仍可查看。</p>
            <button type="button" className="chem-button" onClick={() => { setFailed(false); setAttempt((value) => value + 1) }}>
              重试三维视图
            </button>
          </div>
        )}
        <div className="chem-elements" aria-label="粒子图例">
          {elements.map(({ label, name, color }) => (
            <span key={label} title={name}><i style={{ backgroundColor: color }} aria-hidden="true" />{label}</span>
          ))}
          {guides && <span><i className="chem-elements__guide" aria-hidden="true" />{guideLabel ?? '近邻'}</span>}
          {chiralCarbonCount !== undefined && <span role="status">
            {chiralCarbonCount > 0 && <i className="chem-elements__chirality" style={{ borderColor: chiralCarbonColors[theme] }} aria-hidden="true" />}
            {chiralCarbonCount === 0 ? '无手性碳' : `${chiralCarbonCount} 个手性碳`}
          </span>}
        </div>
      </div>
      <div className="chem-display__toolbar">
        <span className="chem-viewport__hint">拖动旋转 · 点空白取消选中</span>
        <div className="chem-controls" role="group" aria-label="三维视图操作">
          <button type="button" title="粒子标签" aria-label="粒子标签" aria-pressed={showLabels} disabled={failed}
            onClick={() => setShowLabels((value) => !value)}><Tag aria-hidden="true" /></button>
          <button type="button" title="缩小" aria-label="缩小" disabled={failed}
            onClick={() => scene.current?.zoom(1 / 1.22)}><Minus aria-hidden="true" /></button>
          <button type="button" title="放大" aria-label="放大" disabled={failed}
            onClick={() => scene.current?.zoom(1.22)}><Plus aria-hidden="true" /></button>
          {model.view === 'packing' && <button type="button" title="沿 c 轴俯视" aria-label="沿 c 轴俯视" disabled={failed}
            onClick={() => scene.current?.lookDown()}><ArrowDownToLine aria-hidden="true" /></button>}
          <button type="button" title="复位视角" aria-label="复位视角" disabled={failed}
            onClick={() => scene.current?.reset()}><RotateCcw aria-hidden="true" /></button>
        </div>
      </div>
    </>
  )
}
