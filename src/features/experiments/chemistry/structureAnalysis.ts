import {
  add, angleDegrees, centeredCrystalPoint, crystalNeighbors, inCell, orientedMolecule, origin,
  type PeriodicBond,
} from './geometry'
import type { Crystal, Molecule, MolecularBond, Point3 } from './types'

export interface AngleReadout {
  id: string
  label: string
  degrees: number
  points: [Point3, Point3, Point3]
  needsContext: boolean
  range?: [number, number]
}

export function molecularNeighbors(molecule: Pick<Molecule, 'bonds'>, atom: number) {
  return molecule.bonds.flatMap(({ from, to, order }) => {
    if (from === atom) return [{ index: to, order }]
    if (to === atom) return [{ index: from, order }]
    return []
  })
}

export function chiralCarbonIndices(molecule: Pick<Molecule, 'atoms' | 'bonds'>) {
  const neighbors = molecule.atoms.map((_, index) => molecularNeighbors(molecule, index))
  const centers = molecule.atoms.flatMap(({ element }, center) => {
    const groups = neighbors[center]
    if (element !== 'C' || groups.length !== 4 || groups.some(({ order }) => order !== 1)) return []

    // Compare the four substituents by connectivity, with the candidate carbon held fixed.
    let classes = molecule.atoms.map((atom, index) => index === center ? '*' : atom.element)
    let classCount = new Set(classes).size
    while (new Set(groups.map(({ index }) => classes[index])).size < 4) {
      const signatures = new Map<string, string>()
      classes = classes.map((current, index) => {
        const bonds = neighbors[index].map((bond) => `${bond.order}:${classes[bond.index]}`).sort()
        const signature = [current, ...bonds].join('|')
        const next = signatures.get(signature) ?? String(signatures.size)
        signatures.set(signature, next)
        return next
      })
      if (signatures.size === classCount) return []
      classCount = signatures.size
    }
    return [center]
  })
  return new Set(centers)
}

export function firstMolecularSite(molecule: Molecule) {
  return molecule.atoms.findIndex(({ element }, i) =>
    element !== 'H' && molecularNeighbors(molecule, i).length > 1)
}

export function molecularBondCounts(bonds: MolecularBond[]) {
  return {
    sigma: bonds.length,
    pi: bonds.reduce((sum, { order }) => sum + (order === 1.5 ? 0 : order - 1), 0),
    delocalized: bonds.some(({ order }) => order === 1.5),
  }
}

type SiteDescription = { shape: string; vsepr: string; hybrid: string }

const specificSites: Record<string, SiteDescription> = {
  'water': { shape: 'V 形', vsepr: 'AX₂E₂', hybrid: 'sp³（简化模型）' },
  'carbon-dioxide': { shape: '直线形', vsepr: 'AX₂', hybrid: 'sp' },
  'ammonia': { shape: '三角锥形', vsepr: 'AX₃E', hybrid: 'sp³（近似）' },
  'hydrogen-sulfide': { shape: 'V 形', vsepr: 'AX₂E₂', hybrid: '3p 成键为主' },
  'sulfur-dioxide': { shape: 'V 形', vsepr: 'AX₂E', hybrid: 'sp²（局部近似）' },
  'nitrogen-dioxide': { shape: 'V 形', vsepr: '两个成键域 · 一个未成对电子', hybrid: '平面成键近似' },
  'nitrous-oxide': { shape: '直线形', vsepr: 'AX₂', hybrid: 'sp（中央 N）' },
  'ozone': { shape: 'V 形', vsepr: 'AX₂E', hybrid: 'sp²（局部近似）' },
  'phosphine': { shape: '三角锥形', vsepr: 'AX₃E', hybrid: '3p 成键为主' },
  'boron-trifluoride': { shape: '平面三角形', vsepr: 'AX₃', hybrid: 'sp²' },
  'silicon-tetrachloride': { shape: '正四面体', vsepr: 'AX₄', hybrid: 'sp³（近似）' },
  'phosphorus-trichloride': { shape: '三角锥形', vsepr: 'AX₃E', hybrid: 'sp³（简化模型）' },
  'sulfur-tetrafluoride': { shape: '跷跷板形', vsepr: 'AX₄E', hybrid: '超价成键' },
  'phosphorus-pentafluoride': { shape: '三角双锥', vsepr: 'AX₅', hybrid: '超价成键' },
  'sulfur-hexafluoride': { shape: '正八面体', vsepr: 'AX₆', hybrid: '超价成键' },
  'xenon-difluoride': { shape: '直线形', vsepr: 'AX₂E₃', hybrid: '超价成键' },
}

export function describeSite(molecule: Molecule, index: number): SiteDescription {
  if (index < 0) return { shape: '直线形', vsepr: '双原子分子', hybrid: '—' }
  const { element } = molecule.atoms[index]
  const bonds = molecularNeighbors(molecule, index)
  const degree = bonds.length

  if (degree === 1) {
    const hybrid = element === 'H' ? '1s' : element === 'O' && bonds[0].order === 2 ? 'sp²（羰基近似）' : '—'
    return { shape: '端位原子', vsepr: '一个成键方向', hybrid }
  }
  const specific = specificSites[molecule.id]
  if (specific) return specific
  if (element === 'C' && degree === 4) {
    return { shape: molecule.id === 'methane' || molecule.id === 'carbon-tetrachloride' ? '正四面体' : '四面体形', vsepr: 'AX₄', hybrid: 'sp³' }
  }
  if (element === 'C' && degree === 3) return { shape: '平面三角形', vsepr: 'AX₃', hybrid: 'sp²' }
  if (element === 'C' && degree === 2) return { shape: '直线形', vsepr: 'AX₂', hybrid: 'sp' }
  if (element === 'O' && degree === 2) {
    const conjugated = bonds.some(({ index: neighbor }) =>
      molecularNeighbors(molecule, neighbor).some(({ index: next, order }) => next !== index && order > 1))
    return { shape: 'V 形', vsepr: 'AX₂E₂', hybrid: conjugated ? 'sp²（共轭近似）' : 'sp³（近似）' }
  }
  if (element === 'N' && degree === 3) {
    return molecule.id === 'urea'
      ? { shape: '近似平面三角形', vsepr: '孤对电子参与共轭', hybrid: 'sp²（共轭近似）' }
      : { shape: '三角锥形', vsepr: 'AX₃E', hybrid: 'sp³（近似）' }
  }
  return { shape: '局部构型', vsepr: '—', hybrid: '—' }
}

type AnglePoint = { element: string; position: Point3 }

function anglesAt(center: AnglePoint, neighbors: AnglePoint[], prefix: string, mapPoint: (point: Point3) => Point3) {
  const values: AngleReadout[] = []
  for (let i = 0; i < neighbors.length; i += 1) {
    for (let j = i + 1; j < neighbors.length; j += 1) {
      const first = neighbors[i]
      const last = neighbors[j]
      const points: AngleReadout['points'] = [
        mapPoint(first.position), mapPoint(center.position), mapPoint(last.position),
      ]
      const ends = [first.element, last.element].sort()
      values.push({
        id: `${prefix}-${i}-${j}`,
        label: `${ends[0]}–${center.element}–${ends[1]}`,
        degrees: angleDegrees(...points),
        points,
        needsContext: !inCell(first.position) || !inCell(last.position),
      })
    }
  }
  return values.sort((a, b) => a.label.localeCompare(b.label) || a.degrees - b.degrees)
}

export function molecularAngles(molecule: Pick<Molecule, 'atoms' | 'bonds'>, index: number) {
  if (index < 0) return []
  const atoms = orientedMolecule(molecule.atoms)
  const neighbors = molecularNeighbors(molecule, index).map((atom) => atoms[atom.index])
  const values = anglesAt(atoms[index], neighbors, `m${index}`, (point) => point)
  return uniqueAngles(values).map((angle) => ({ ...angle, needsContext: false }))
}

function uniqueAngles(values: AngleReadout[]) {
  return values.filter(({ label, degrees }, i) => {
    const previous = values[i - 1]
    return !previous || previous.label !== label || degrees - previous.degrees >= 0.45
  })
}

export function crystalAngles(crystal: Crystal, bonds: PeriodicBond[], site?: number, offset: Point3 = origin): AngleReadout[] {
  if (!crystal.contacts) return []
  if (site !== undefined) {
    const atom = crystal.basis[site]
    const center = { ...atom, position: add(atom.position, offset) }
    const neighbors = crystalNeighbors(crystal, bonds, site).map((neighbor) =>
      ({ ...neighbor, position: add(neighbor.position, offset) }))
    return uniqueAngles(anglesAt(center, neighbors, `c${site}`, (point) => centeredCrystalPoint(crystal, point))).slice(0, 3)
  }
  const rule = crystal.contacts
  const centers = [...new Set([rule.from, rule.to])]
  return centers.flatMap((element) => {
    const indexes = crystal.basis.flatMap((atom, i) => atom.element === element ? [i] : [])
    if (crystal.id === 'graphite') indexes.sort((a, b) => crystal.basis[b].position[2] - crystal.basis[a].position[2])
    const values = indexes.map((i) => anglesAt(
      crystal.basis[i], crystalNeighbors(crystal, bonds, i), `c${i}`,
      (point) => centeredCrystalPoint(crystal, point),
    ))
    if (crystal.id === 'quartz') {
      const sorted = values.flat().sort((a, b) => a.degrees - b.degrees)
      const candidates = sorted.filter((angle) => !angle.needsContext)
      const representative = candidates[0] ?? sorted[0]
      if (!representative) return []
      const min = sorted[0].degrees
      const max = sorted[sorted.length - 1].degrees
      return [{ ...representative, range: max - min > 0.2 ? [min, max] : undefined }]
    }
    // Prefer a site whose defining neighbors already lie inside the frame.
    const local = values.find((angles) => angles.some(({ needsContext }) => !needsContext)) ?? values[0] ?? []
    return uniqueAngles(local).slice(0, 3)
  })
}
