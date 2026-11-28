import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, Ruler, ScanLine } from 'lucide-react'
import { add, atomLabel, centeredCrystalPoint, crystalNeighbors, isOrigin, length, origin, periodicBonds, subscript, subtract, toCartesian, type PeriodicBond } from './geometry'
import { buildClosePackedPrism, buildGraphiteLayers } from './crystalViews'
import { buildPackedModel, packedParticles, particleNeighbors, selectedParticle, type PackedParticle } from './crystalParticles'
import { atomicNeighbors, buildCrystalModel, buildMoleculeModel, ionSite } from './renderModel'
import {
  chiralCarbonIndices, crystalAngles, describeSite, firstMolecularSite, molecularAngles, molecularBondCounts, type AngleReadout,
} from './structureAnalysis'
import { StructureViewport, XRAY_DURATION } from './StructureViewport'
import type { Crystal, Material, Molecule, Point3 } from './types'

interface WorkbenchProps {
  material: Material
  xray: boolean
  highlightChiralCarbons: boolean
  autoRotate: boolean
  reducedMotion: boolean
  onMaterial: (id: string) => void
}

function StructureSource({ material }: { material: Material }) {
  return (
    <details className="chem-source">
      <summary>结构数据与说明 <ChevronDown aria-hidden="true" /></summary>
      <p>{material.source.description}</p>
      {material.kind === 'molecule' && (
        <p>VSEPR 中 A 代表所选中心原子，X 代表成键方向，E 代表孤电子对。杂化读数采用局部成键模型。</p>
      )}
      <a href={material.source.url} target="_blank" rel="noreferrer">{material.source.label} <ArrowUpRight aria-hidden="true" /></a>
    </details>
  )
}

function CrystalFacts({ crystal, site, bonds, species, nearCount, centerView }: {
  crystal: Crystal
  site: number | null
  bonds: PeriodicBond[]
  species: PackedParticle['species'][]
  nearCount: number
  centerView: boolean
}) {
  const { a, b, c, alpha = 90, beta = 90, gamma } = crystal.cell
  const cellSize = a === b && b === c ? `a = b = c = ${a.toFixed(3)} Å`
    : a === b ? `a = b = ${a.toFixed(3)} Å · c = ${c.toFixed(3)} Å`
    : `a = ${a.toFixed(3)} · b = ${b.toFixed(3)} · c = ${c.toFixed(3)} Å`
  const cellAngles = ([['α', alpha], ['β', beta], ['γ', gamma]] as const).flatMap(([name, degrees]) =>
    degrees === 90 ? [] : [`${name} = ${Number(degrees.toFixed(2))}°`])
  const neighbors = site === null || centerView ? [] : crystalNeighbors(crystal, bonds, site)
  const symbol = site === null ? undefined : crystal.basis[site].element
  const selected = site === null || !symbol ? undefined : centerView ? species[0]?.label
    : ionSite(crystal, symbol)?.label ?? atomLabel(crystal.basis, site)
  return (
    <dl className="chem-facts">
      <div><dt>晶系 · 空间群</dt><dd>{crystal.system} · {crystal.spaceGroup}</dd></div>
      <div><dt>{crystal.idealized ? '模型参数' : '晶格参数'}</dt><dd>{cellSize}{cellAngles.length > 0 && <small>{cellAngles.join(' · ')}</small>}</dd></div>
      <div><dt>局部配位</dt><dd>{crystal.coordination}</dd></div>
      {crystal.localHybridization && <div><dt>杂化模型</dt><dd>{crystal.localHybridization}</dd></div>}
      {species.map(({ label, shape, vsepr }) => shape && (
        <div key={label}><dt>{label} 构型</dt><dd>{shape}{vsepr && <small>{vsepr}</small>}</dd></div>
      ))}
      {selected && <div><dt>所选粒子</dt><dd>{selected}
        {neighbors.length > 0 && <small>{neighbors.length} 个{crystal.contacts?.kind === 'coordination' ? '配位近邻' : '成键原子'}</small>}
        {nearCount > 0 && <small>{nearCount} 个{crystal.packing?.particle ?? '原子'}近邻</small>}
      </dd></div>}
    </dl>
  )
}

function MolecularFacts({ molecule, site, onSite }: { molecule: Molecule; site: number | null; onSite: (index: number | null) => void }) {
  const representative = site ?? firstMolecularSite(molecule)
  const facts = describeSite(molecule, representative)
  const singleBond = molecule.atoms.length === 2 ? molecule.bonds[0] : undefined
  return (
    <>
      {molecule.atoms.length > 2 && (
        <label className="chem-site">
          <span>观察原子</span>
          <select value={site ?? ''} onChange={(event) => onSite(event.target.value === '' ? null : Number(event.target.value))}>
            <option value="">选择原子</option>
            {molecule.atoms.map(({ element }, i) =>
              (element !== 'H' || i === site) && <option key={i} value={i}>{atomLabel(molecule.atoms, i)}</option>)}
          </select>
        </label>
      )}
      <dl className="chem-facts">
        <div><dt>{site === null && molecule.atoms.length > 2 ? '代表构型' : molecule.family === '有机分子' && molecule.atoms.length > 2 ? '局部构型' : '空间构型'}</dt><dd>{facts.shape}</dd></div>
        <div><dt>VSEPR</dt><dd>{facts.vsepr}</dd></div>
        <div><dt>杂化模型</dt><dd>{facts.hybrid}</dd></div>
        {singleBond && <div><dt>键长</dt><dd>
          {length(subtract(molecule.atoms[singleBond.from].position, molecule.atoms[singleBond.to].position)).toFixed(3)} Å
        </dd></div>}
      </dl>
    </>
  )
}

function sharingEquation(positions: Point3[]) {
  const contributions = ['', ' × ½', ' × ¼', ' × ⅛']
  const counts = [0, 0, 0, 0]
  for (const position of positions) {
    const boundaries = position.filter((value) => Math.abs(value) < 1e-8).length
    counts[boundaries] += 2 ** boundaries
  }
  const terms = [3, 2, 1, 0].flatMap((boundaries) => counts[boundaries] ? [`${counts[boundaries]}${contributions[boundaries]}`] : [])
  return counts.slice(1).some(Boolean) ? `${terms.join(' + ')} = ${positions.length}` : `${positions.length}（胞内）`
}

function CrystalInventory({ crystal, prism, layers, groups }: {
  crystal: Crystal
  prism: boolean
  layers: boolean
  groups: Map<string, PackedParticle[]>
}) {
  const positions = new Map<string, Point3[]>()
  if (groups.size) {
    for (const [label, group] of groups) positions.set(label, group.map(({ center }) => center))
  } else {
    for (const { element, position } of crystal.basis) {
      const label = ionSite(crystal, element)?.label ?? element
      const sites = positions.get(label) ?? []
      sites.push(position)
      positions.set(label, sites)
    }
  }
  return (
    <section className="chem-inventory" aria-label="晶胞组成">
      <h4>{prism ? '六方棱柱均摊' : '晶胞组成'}</h4>
      {prism ? (
        <><p className="chem-inventory__equation">12 × ⅙ + 2 × ½ + 3 = 6</p><p>上下两层各 7 个位点，中间层 3 个。平行六面体原胞含 2 个原子。</p></>
      ) : (
        <dl>{[...positions].map(([label, points]) => <div key={label}><dt>{label}</dt><dd>{sharingEquation(points)}</dd></div>)}</dl>
      )}
      {crystal.packing && <p>按{crystal.packing.particle}中心均摊。显示完整粒子时，边界上的粒子可伸出晶胞。</p>}
      {crystal.id === 'iodine-crystal' && <p>4 个 I₂ 分子含 8 个 I 原子。</p>}
      {layers && <p>每层六元环按 6 × ⅓ = 2 个 C 均摊。上方的数据对应含两层的原胞。</p>}
      {crystal.family === '离子晶体' && !crystal.packing && <p>电荷按形式离子标注，球径为教学示意。</p>}
    </section>
  )
}

function CrystalCount({ crystal, bonds, step, onStep, packedGroups }: {
  crystal: Crystal; bonds: PeriodicBond[]; step: number; onStep: (index: number) => void
  packedGroups: Map<string, PackedParticle[]>
}) {
  if (!crystal.contacts) return null
  const rule = crystal.contacts
  const anchors = crystal.basis.flatMap((atom, i) => atom.element === rule.from ? [i] : [])
  const groups = anchors.map((index) => bonds.filter(({ from }) => from === index))
  const isSilica = crystal.id === 'quartz' || crystal.id === 'silica-network'
  const isPair = rule.kind === 'coordination'
  const sameElement = rule.from === rule.to
  const pairName = `${rule.from}${rule.order === 2 ? '=' : '–'}${rule.to}`
  const unit = isPair ? '最近邻对' : rule.order === 2 ? '双键' : rule.order === 1.5 ? '层内连接' : '键'
  const perSite = sameElement ? 2 * bonds.length / anchors.length : groups[0].length
  const particleTerms = [...packedGroups].flatMap(([label, units]) => units[0].bonds.length
    ? [{ label, count: units.length, perParticle: units[0].bonds.length }] : [])
  const equation = particleTerms.length ? particleTerms.map(({ count, perParticle }) => `${count} × ${perParticle}`).join(' + ')
    : `${anchors.length} × ${perSite}${sameElement ? ' ÷ 2' : ''}`

  return (
    <section className="chem-count" aria-label={isPair ? '最近邻计数' : '晶胞计键'}>
      <h4>{isPair ? '最近邻计数' : '晶胞计键'}</h4>
      <div className="chem-count__total">
        <strong>{bonds.length}</strong><span>{pairName} {unit} / 晶胞</span>
      </div>
      <p className="chem-count__equation">
        {equation} = {bonds.length}
      </p>
      {isSilica && (
        <>
          <p>每胞均摊 {anchors.length} 个 Si。选取一组互不重复的 Si 代表，各数 {perSite} 条键。跨界键延伸到相邻的 O。</p>
          {step === -1 ? (
            <button type="button" className="chem-button chem-button--outline chem-count__action" onClick={() => onStep(0)}>
              <ScanLine aria-hidden="true" /> 逐个数 Si 的键
            </button>
          ) : (
            <div className="chem-count__walkthrough">
              <div className="chem-segment" role="group" aria-label="选择要计数的硅原子">
                {anchors.map((index, i) => (
                  <button type="button" key={index} aria-pressed={step === i} onClick={() => onStep(i)}>
                    {atomLabel(crystal.basis, index)}
                  </button>
                ))}
              </div>
              <p role="status">{atomLabel(crystal.basis, anchors[step])} 的 {groups[step].length} 条键已标亮。
                数到这里共 {groups.slice(0, step + 1).flat().length} 条。</p>
              <button type="button" className="chem-text-button" onClick={() => onStep(-1)}>退出计数</button>
            </div>
          )}
        </>
      )}
      {particleTerms.length > 0 && <p>{particleTerms.map(({ label, perParticle }) => `每个 ${label} 有 ${perParticle} 条${pairName} ${unit}`).join('。')}。</p>}
      {!isSilica && !packedGroups.size && sameElement && <p>从两端计数会重复，每个连接计入一次。</p>}
      {isSilica && <p>用 O 校验也可得到 {crystal.basis.filter(({ element }) => element === 'O').length} × 2 = {bonds.length} 条 Si–O 键。</p>}
      {isPair && <p>虚线标示阳离子与阴离子的最近邻配位。</p>}
      {rule.order === 2 && <p>每个 C=O 含一条 σ 键与一条 π 键。</p>}
    </section>
  )
}

function MolecularCount({ molecule }: { molecule: Molecule }) {
  const { sigma, pi, delocalized } = molecularBondCounts(molecule.bonds)
  return (
    <section className="chem-count chem-count--molecule">
      <h4>成键计数</h4>
      <div className="chem-count__molecular">
        <span><b>{sigma}</b> 条 σ 键</span>
        <span><b>{pi > 0 || !delocalized ? pi : ''}</b>{pi > 0 || !delocalized ? ' 条 π 键' : 'π 电子离域'}</span>
      </div>
      {delocalized && <p>{pi > 0 ? '数字统计局部 π 键，虚线表示另外的离域部分。' : '虚线标示离域部分。'}</p>}
    </section>
  )
}

function AngleList({ angles, active, xray, scanning, coordination, idealized, onAngle }: {
  angles: AngleReadout[]
  active: AngleReadout | null
  xray: boolean
  scanning: boolean
  coordination: boolean
  idealized?: boolean
  onAngle: (angle: AngleReadout) => void
}) {
  if (!angles.length) return null
  return (
    <section className="chem-angles" aria-label={coordination ? '配位角' : '键角'}>
      <h4><Ruler aria-hidden="true" />{coordination ? '代表配位角' : idealized ? '理想模型键角' : '键角'}</h4>
      <ul>
        {angles.map((angle) => {
          const selected = angle.id === active?.id
          const reading = angle.degrees.toFixed(1)
          const value = angle.range && !selected
            ? `${angle.range[0].toFixed(1)}–${angle.range[1].toFixed(1)}°`
            : `${reading}°`
          return (
            <li key={angle.id}>
              <button type="button" aria-pressed={selected} onClick={() => onAngle(angle)}>
                <span>{angle.label}</span>
                <strong>{xray && (!selected || scanning) ? (selected ? '读取中' : '测量') : value}</strong>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

type StructureView = 'teaching' | 'cell' | 'centers' | 'particle'

export function StructureWorkbench({ material, xray, highlightChiralCarbons, autoRotate, reducedMotion, onMaterial }: WorkbenchProps) {
  const display = useRef<HTMLElement>(null)
  const [showContext, setShowContext] = useState(false)
  const [site, setSite] = useState<number | null>(() => {
    const initial = material.kind === 'molecule' ? firstMolecularSite(material) : -1
    return initial >= 0 ? initial : null
  })
  const [view, setView] = useState<StructureView>(() => {
    if (material.kind !== 'crystal') return 'cell'
    if (material.packing) return material.packing.defaultCenters ? 'centers' : 'cell'
    return material.defaultPrimitive ? 'cell' : 'teaching'
  })
  const [colorLayers, setColorLayers] = useState(true)
  const [particleType, setParticleType] = useState<string | null>(null)
  const [siteOffset, setSiteOffset] = useState<Point3>(origin)
  const [showTetrahedra, setShowTetrahedra] = useState(false)
  const [countStep, setCountStep] = useState(-1)
  const [angle, setAngle] = useState<AngleReadout | null>(null)
  const [revision, setRevision] = useState<number | null>(null)
  const sequence = useRef(0)
  const sweep = xray && !reducedMotion ? revision : null
  const crystal = material.kind === 'crystal' ? material : null
  const isSilica = crystal?.id === 'quartz' || crystal?.id === 'silica-network'
  const prism = crystal?.presentation === 'hcp' && view === 'teaching'
  const layers = crystal?.presentation === 'layers' && view === 'teaching'
  const bonds = useMemo(() => crystal ? periodicBonds(crystal) : [], [crystal])
  const packing = crystal?.packing
  const particles = useMemo(() => crystal ? packedParticles(crystal, bonds) : [], [crystal, bonds])
  const packedGroups = new Map<string, PackedParticle[]>()
  for (const particle of particles) {
    const group = packedGroups.get(particle.species.label) ?? []
    group.push(particle)
    packedGroups.set(particle.species.label, group)
  }
  const isolated = view === 'particle' && crystal && particles.length > 0
    ? Math.max(0, particles.findIndex(({ species }) => species.label === particleType)) : undefined
  const focus = isSilica && crystal && countStep >= 0
    ? crystal.basis.flatMap(({ element }, index) => element === 'Si' ? [index] : [])[countStep]
    : site ?? -1
  const focusOffset = countStep >= 0 ? origin : siteOffset
  const chiralCarbons = useMemo(() =>
    highlightChiralCarbons && material.kind === 'molecule' && material.family === '有机分子'
      ? chiralCarbonIndices(material) : undefined, [highlightChiralCarbons, material])
  const model = useMemo(() => {
    if (material.kind === 'molecule') return buildMoleculeModel(material, site ?? -1, chiralCarbons)
    if (prism) return buildClosePackedPrism(material, showContext, focus, focusOffset, colorLayers)
    if (layers) return buildGraphiteLayers(material, showContext, focus, focusOffset)
    if (packing) return buildPackedModel(material, particles, {
      centers: view === 'centers', context: showContext,
      focus: focus < 0 ? null : { index: focus, offset: focusOffset }, isolated,
    })
    return buildCrystalModel(material, bonds, showContext, focus, showTetrahedra, focusOffset)
  }, [material, bonds, showContext, focus, focusOffset, site, prism, layers, showTetrahedra, colorLayers, packing, particles, view, isolated, chiralCarbons])
  const angles = useMemo(() => {
    if (material.kind === 'molecule') return molecularAngles(material, site ?? firstMolecularSite(material))
    if (isolated === undefined) {
      const index = view === 'centers' && material.packing ? undefined : site ?? undefined
      return crystalAngles(material, bonds, index, siteOffset)
    }
    const group = particles[isolated]
    const atoms = group.sites.map(({ index, offset }) => ({
      element: material.basis[index].element,
      position: toCartesian(material.cell, add(material.basis[index].position, offset)),
    }))
    const localBonds = group.bonds.map(([from, to]) => ({ from, to, order: material.contacts?.order ?? 1 }))
    const picked = group.sites.findIndex(({ index }) => index === (site ?? group.anchor.index))
    return molecularAngles({ atoms, bonds: localBonds }, picked)
  }, [material, bonds, site, siteOffset, particles, isolated, view])
  const selection = packing && site !== null ? selectedParticle(particles, { index: site, offset: siteOffset }) : null
  const selectedSpecies = isolated !== undefined ? [particles[isolated].species]
    : selection ? [particles[selection.index].species] : [...packedGroups.values()].map(([particle]) => particle.species)
  const nearCount = isolated !== undefined || !crystal || site === null ? 0
    : selection ? particleNeighbors(crystal, particles, selection.index, selection.offset).length
    : atomicNeighbors(crystal, site, siteOffset).length
  const canProbe = crystal && isolated === undefined && (packing?.nearest || crystal.nearest || crystal.contacts?.kind === 'coordination')
  const sliceLabel = prism ? '六方棱柱' : layers ? '层状片段' : crystal?.presentation === 'hcp' ? '原胞' : '单晶胞'
  let viewNote: string | undefined
  if (isolated !== undefined) viewNote = particles[isolated].species.label
  else if (model.view === 'helix') viewNote = '沿 c 轴 · SiO₄ 共顶点螺旋链'
  else if (showTetrahedra) viewNote = 'SiO₄ 四面体共用 O 角点'
  else if (nearCount) viewNote = packing?.hydrogenBonds ? '4 个氢键近邻' : `${nearCount} 个${packing?.particle ?? '原子'}近邻`
  else if (prism) viewNote = 'A–B–A · 7 / 3 / 7 个位点'
  else if (layers) viewNote = '六元环 · AB 堆积 · 层间距 3.35 Å'
  else if (packing && view === 'centers') viewNote = `球表示${packing.particle}中心`

  useEffect(() => {
    if (revision === null) return
    const timeout = window.setTimeout(() => setRevision(null), XRAY_DURATION)
    return () => window.clearTimeout(timeout)
  }, [revision])

  function clearAngle() {
    setAngle(null)
    setRevision(null)
  }

  function chooseSlice(context: boolean) {
    setShowContext(context)
    if (!context) {
      setCountStep(-1)
      setSite(null)
      setSiteOffset(origin)
      setShowTetrahedra(false)
      clearAngle()
    }
  }

  function chooseAngle(next: AngleReadout) {
    if (angle?.id === next.id) {
      clearAngle()
      return
    }
    setCountStep(-1)
    if (packing && view === 'centers') {
      setView('cell')
      setSite(null)
      setSiteOffset(origin)
    } else if (next.needsContext && !packing && !layers) setShowContext(true)
    const viewport = display.current?.querySelector('.chem-viewport')
    if (viewport) {
      const bounds = viewport.getBoundingClientRect()
      const midpoint = bounds.top + bounds.height / 2
      if (midpoint < 105 || midpoint > window.innerHeight - 24) {
        viewport.scrollIntoView({ block: 'center', behavior: 'instant' })
      }
    }
    setAngle(next)
    setRevision(xray && !reducedMotion ? ++sequence.current : null)
  }

  function chooseSite(index: number | null, offset: Point3 = origin) {
    const next = index === site && isOrigin(subtract(offset, siteOffset)) ? null : index
    setSite(next)
    setSiteOffset(next === null ? origin : offset)
    setCountStep(-1)
    if (crystal && isolated === undefined && next !== null && (crystal.contacts || crystal.nearest)) setShowContext(true)
    clearAngle()
  }

  function chooseCountStep(index: number) {
    clearAngle()
    setSite(null)
    setSiteOffset(origin)
    setCountStep(index)
    if (index >= 0) setShowContext(true)
  }

  function chooseView(next: StructureView) {
    if (view === next) return
    if (next === 'particle' && selection) setParticleType(particles[selection.index].species.label)
    setView(next)
    chooseSite(null)
  }

  function probeNeighbors() {
    if (!crystal) return
    if (site !== null) {
      chooseSite(null)
      return
    }
    if (packing) {
      const distance = (particle: PackedParticle) => length(centeredCrystalPoint(crystal, particle.center))
      const particle = particles.reduce((closest, candidate) => distance(candidate) < distance(closest) ? candidate : closest)
      chooseSite(particle.anchor.index, particle.anchor.offset)
      return
    }
    if (prism) {
      chooseSite(1)
      return
    }
    const representative = crystal.basis.findIndex(({ element, position }) =>
      (!crystal.contacts || element === crystal.contacts.from) && position.every((value) => value > 0))
    chooseSite(Math.max(0, representative))
  }

  function toggleTetrahedra() {
    chooseSite(null)
    setShowTetrahedra((value) => !value)
    if (!showTetrahedra) setShowContext(true)
    clearAngle()
  }

  return (
    <div className="chem-workbench">
      <section ref={display} className="chem-display" aria-label={`${material.name}三维视图`}>
        <header className="chem-display__heading">
          <div>
            <h3>{subscript(material.formula)}</h3>
            <p>{material.name}{crystal && ` · ${crystal.phase}`}</p>
          </div>
          {crystal && isolated === undefined && (
            <div className="chem-segment chem-cell-modes" role="group" aria-label="晶体显示范围">
              <button type="button" aria-pressed={!showContext} onClick={() => chooseSlice(false)}>{sliceLabel}</button>
              <button type="button" aria-pressed={showContext} onClick={() => chooseSlice(true)}>晶体空间</button>
            </div>
          )}
        </header>
        {crystal && (isSilica || crystal.presentation || packing || canProbe) && (
          <div className="chem-display__options">
            {isSilica && (
              <label className="chem-model-choice"><span>结构模型</span>
                <select aria-label="二氧化硅结构模型" value={material.id} onChange={(event) => onMaterial(event.target.value)}>
                  <option value="quartz">α-石英 · 298 K</option><option value="silica-network">理想立方网络</option>
                </select>
              </label>
            )}
            {crystal.presentation && (
              <div className="chem-segment" role="group" aria-label="观察方式">
                <button type="button" aria-pressed={view === 'teaching'} onClick={() => chooseView('teaching')}>
                  {crystal.presentation === 'layers' ? '六元环层' : '六方棱柱'}
                </button>
                <button type="button" aria-pressed={view === 'cell'} onClick={() => chooseView('cell')}>
                  {crystal.presentation === 'layers' ? '晶胞' : '原胞'}
                </button>
              </div>
            )}
            {packing && (
              <div className="chem-segment" role="group" aria-label="观察方式">
                <button type="button" aria-pressed={view === 'centers'} onClick={() => chooseView('centers')}>{packing.particle}中心</button>
                <button type="button" aria-pressed={view === 'cell'} onClick={() => chooseView('cell')}>完整{packing.particle}</button>
                <button type="button" aria-pressed={view === 'particle'} onClick={() => chooseView('particle')}>单个{packing.particle}</button>
              </div>
            )}
            {isolated !== undefined && packedGroups.size > 1 && (
              <label className="chem-model-choice"><span>观察离子</span>
                <select value={particles[isolated].species.label} onChange={(event) => {
                  setParticleType(event.target.value)
                  chooseSite(null)
                }}>
                  {[...packedGroups.keys()].map((label) => <option key={label}>{label}</option>)}
                </select>
              </label>
            )}
            {prism && <button type="button" className="chem-button chem-button--outline" aria-pressed={colorLayers}
              onClick={() => setColorLayers((value) => !value)}>A/B 层着色</button>}
            {isSilica && <button type="button" className="chem-button chem-button--outline" aria-pressed={showTetrahedra}
              onClick={toggleTetrahedra}>{crystal.id === 'quartz' ? 'SiO₄ 螺旋链' : 'SiO₄ 四面体'}</button>}
            {canProbe ? <button type="button" className="chem-button chem-button--outline" aria-pressed={site !== null}
              onClick={probeNeighbors}>{packing?.hydrogenBonds ? '观察氢键' : '观察近邻'}</button> : null}
          </div>
        )}
        <StructureViewport key={isolated} model={model} context={showContext && isolated === undefined} autoRotate={autoRotate && !reducedMotion}
          angle={sweep === null ? angle : null} sweep={sweep} onAtom={chooseSite} note={viewNote} chiralCarbonCount={chiralCarbons?.size}
          guideLabel={packing?.hydrogenBonds ? view === 'centers' ? '氢键近邻' : '氢键' : undefined} />
      </section>
      <aside className="chem-inspector" tabIndex={0} aria-label="结构解析">
        <header className="chem-inspector__heading">
          <h3>结构解析</h3>
          <span>{material.family}</span>
        </header>
        {material.kind === 'crystal' ? (
          <>
            <CrystalFacts crystal={material} site={focus >= 0 ? focus : null} bonds={bonds} species={selectedSpecies}
              nearCount={nearCount} centerView={view === 'centers'} />
            <CrystalInventory crystal={material} prism={prism} layers={layers} groups={packedGroups} />
            <CrystalCount crystal={material} bonds={bonds} step={countStep} onStep={chooseCountStep} packedGroups={packedGroups} />
            {isolated !== undefined && <p className="chem-specimen-note">当前粒子含 {particles[isolated].sites.length} 个原子，{particles[isolated].bonds.length} 条内部共价连接。</p>}
            {(material.id === 'ice-ih' || material.id === 'dry-ice') && <button type="button"
              className="chem-text-button chem-comparison-link"
              onClick={() => onMaterial(material.id === 'ice-ih' ? 'dry-ice' : 'ice-ih')}>
              {material.id === 'ice-ih' ? '对照干冰的 12 个近邻' : '对照普通冰的 4 条氢键'}
            </button>}
          </>
        ) : (
          <>
            <MolecularFacts molecule={material} site={site} onSite={chooseSite} />
            <MolecularCount molecule={material} />
          </>
        )}
        <AngleList angles={angles} active={angle} xray={xray} scanning={sweep !== null}
          coordination={crystal?.contacts?.kind === 'coordination'} idealized={crystal?.idealized} onAngle={chooseAngle} />
        {material.note && <p className="chem-specimen-note">{material.note}</p>}
        <StructureSource material={material} />
      </aside>
    </div>
  )
}
