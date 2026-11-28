import {
  add, atomLabel, centeredCrystalPoint, clipFractionalSegment, crystalNeighbors, inCell, interpolate, isOrigin,
  length, nearestSites, neighboringCells, orientedMolecule, origin, scale, subtract, type PeriodicBond, type PeriodicSite,
} from './geometry'
import type { BondOrder, Crystal, Molecule, Point3 } from './types'

export interface ModelAtom {
  index?: number
  offset?: Point3
  label?: string
  element: string
  position: Point3
  radius?: number
  color?: string
  legend?: string
  ghost: boolean
  selected: boolean
  chiral?: boolean
}

export interface ModelBond {
  from: Point3
  to: Point3
  order: BondOrder
  ghost: boolean
  selected: boolean
  coordination?: boolean
  guide?: boolean
}

export interface RenderModel {
  atoms: ModelAtom[]
  bonds: ModelBond[]
  edges: [Point3, Point3][]
  axes: { label: string; from: Point3; to: Point3 }[]
  radius: number
  view?: 'layers' | 'packing' | 'centers' | 'particle' | 'helix'
  tetrahedra?: Point3[][]
}

export const elementAppearance: Record<string, { color: string; name: string; radius: number }> = {
  H: { color: '#e9eef0', name: '氢', radius: .19 },
  He: { color: '#7ebbd2', name: '氦', radius: .48 },
  Ar: { color: '#7d9dd8', name: '氩', radius: .63 },
  Li: { color: '#b190cd', name: '锂', radius: .37 },
  B: { color: '#d6875d', name: '硼', radius: .29 },
  Al: { color: '#6ba3b8', name: '铝', radius: .51 },
  C: { color: '#596570', name: '碳', radius: .32 },
  N: { color: '#497ce5', name: '氮', radius: .33 },
  O: { color: '#e44e46', name: '氧', radius: .34 },
  F: { color: '#86bf49', name: '氟', radius: .33 },
  Na: { color: '#a368d2', name: '钠', radius: .43 },
  Mg: { color: '#57ac74', name: '镁', radius: .46 },
  Si: { color: '#3aaea9', name: '硅', radius: .41 },
  P: { color: '#e99137', name: '磷', radius: .39 },
  S: { color: '#e1b83b', name: '硫', radius: .39 },
  Cl: { color: '#58a65c', name: '氯', radius: .4 },
  Br: { color: '#ad624c', name: '溴', radius: .44 },
  K: { color: '#ac7ad0', name: '钾', radius: .51 },
  Ca: { color: '#6eb36c', name: '钙', radius: .45 },
  Fe: { color: '#bd8f78', name: '铁', radius: .51 },
  Cu: { color: '#d79158', name: '铜', radius: .52 },
  Ti: { color: '#79a9bb', name: '钛', radius: .45 },
  Zn: { color: '#8899cb', name: '锌', radius: .43 },
  Ag: { color: '#aebec9', name: '银', radius: .51 },
  Au: { color: '#dfb759', name: '金', radius: .51 },
  Ni: { color: '#78a68c', name: '镍', radius: .48 },
  Sn: { color: '#7c9eb4', name: '锡', radius: .47 },
  W: { color: '#8694af', name: '钨', radius: .48 },
  I: { color: '#9166b4', name: '碘', radius: .49 },
  Xe: { color: '#8e76bc', name: '氙', radius: .46 },
  Cs: { color: '#9c68c7', name: '铯', radius: .54 },
}

export function buildMoleculeModel(molecule: Molecule, activeSite: number, chiralCarbons?: ReadonlySet<number>): RenderModel {
  const atoms = orientedMolecule(molecule.atoms).map(({ element, position }, index) => ({
    element, index, position, ghost: false,
    label: atomLabel(molecule.atoms, index), selected: index === activeSite, chiral: chiralCarbons?.has(index),
  }))
  return {
    atoms,
    bonds: molecule.bonds.map(({ from, to, order }) => ({
      from: atoms[from].position, to: atoms[to].position, order,
      ghost: false, selected: false,
    })),
    edges: [],
    axes: [],
    radius: Math.max(...atoms.map(({ position, element }) =>
      length(position) + elementAppearance[element].radius)),
  }
}

const corners: Point3[] = [0, 1].flatMap((x) =>
  [0, 1].flatMap((y) => [0, 1].map((z): Point3 => [x, y, z])))

const cellEdges: [Point3, Point3][] = corners.flatMap((a, i) =>
  corners.slice(i + 1).filter((b) => length(subtract(a, b)) === 1)
    .map((b): [Point3, Point3] => [a, b]))

const unitAxes: { label: string; direction: Point3 }[] = [
  { label: 'a', direction: [1, 0, 0] },
  { label: 'b', direction: [0, 1, 0] },
  { label: 'c', direction: [0, 0, 1] },
]

export function crystalFrame(crystal: Crystal): Pick<RenderModel, 'edges' | 'axes' | 'radius'> {
  const cart = (point: Point3) => centeredCrystalPoint(crystal, point)
  return {
    edges: cellEdges.map(([a, b]) => [cart(a), cart(b)]),
    axes: unitAxes.map(({ label, direction }) =>
      ({ label, from: cart(direction), to: cart(scale(direction, 1.14)) })),
    radius: Math.max(...corners.map((p) => length(cart(p)))) + .4,
  }
}

// Scaled from representative ionic sizes for the ball-and-stick teaching view.
const ions: Record<string, { label: string; radius: number }> = {
  Li: { label: 'Li⁺', radius: .27 }, Na: { label: 'Na⁺', radius: .36 }, K: { label: 'K⁺', radius: .48 },
  Cs: { label: 'Cs⁺', radius: .62 }, Mg: { label: 'Mg²⁺', radius: .26 }, Ca: { label: 'Ca²⁺', radius: .36 },
  Ag: { label: 'Ag⁺', radius: .41 }, Cu: { label: 'Cu⁺', radius: .24 }, Zn: { label: 'Zn²⁺', radius: .25 },
  Ti: { label: 'Ti⁴⁺', radius: .23 }, Sn: { label: 'Sn⁴⁺', radius: .25 }, O: { label: 'O²⁻', radius: .49 },
  F: { label: 'F⁻', radius: .47 }, Cl: { label: 'Cl⁻', radius: .63 }, Br: { label: 'Br⁻', radius: .68 },
  S: { label: 'S²⁻', radius: .63 },
}

export function ionSite(crystal: Crystal, element: string) {
  return crystal.family === '离子晶体' && !crystal.packing ? ions[element] : undefined
}

export function atomicNeighbors(crystal: Crystal, index: number, offset: Point3 = origin) {
  if (!crystal.nearest) return []
  const positions = crystal.basis.map(({ position }) => position)
  return nearestSites(crystal.cell, positions, add(positions[index], offset), crystal.nearest)
}

export function quartzHelix(crystal: Crystal, periodic: readonly PeriodicBond[]): PeriodicSite[] {
  const start: PeriodicSite = { index: 0, offset: origin }
  function upward(site: PeriodicSite): PeriodicSite[] {
    const from = add(crystal.basis[site.index].position, site.offset)
    return periodic.filter((edge) => edge.from === site.index).flatMap((bridge) => periodic
      .filter((edge) => edge.to === bridge.to && edge.from !== site.index)
      .map((edge) => ({ index: edge.from, offset: add(site.offset, subtract(bridge.offset, edge.offset)) })))
      .filter(({ index, offset }) => Math.abs(crystal.basis[index].position[2] + offset[2] - from[2] - 1 / 3) < 1e-7)
  }
  for (const second of upward(start)) {
    for (const third of upward(second)) {
      if (!upward(third).some(({ index, offset }) => index === start.index && isOrigin(subtract(offset, [0, 0, 1])))) continue
      return [-1, 0, 1].flatMap((repeat) => [start, second, third]
        .map((site) => ({ ...site, offset: add(site.offset, [0, 0, repeat]) })))
        .filter(({ index, offset }) => {
          const height = crystal.basis[index].position[2] + offset[2]
          return height > -.25 && height < 1.65
        })
    }
  }
  return []
}

export function buildCrystalModel(
  crystal: Crystal, periodic: PeriodicBond[], context: boolean, focus = -1, showTetrahedra = false, focusOffset: Point3 = origin,
): RenderModel {
  const cart = (point: Point3) => centeredCrystalPoint(crystal, point)
  const atoms: ModelAtom[] = []
  const bonds: ModelBond[] = []
  const helix = showTetrahedra && crystal.id === 'quartz' && focus < 0
  const tetrahedronSites: PeriodicSite[] = helix ? quartzHelix(crystal, periodic) : showTetrahedra ? crystal.basis.flatMap(({ element, position }, index) =>
    element === 'Si' && (focus >= 0 ? index === focus : position.every((value) => value > 0 && value < 1))
      ? [{ index, offset: focusOffset }] : []) : []
  const matches = (site: PeriodicSite, index: number, offset: Point3) => site.index === index && isOrigin(subtract(site.offset, offset))
  const nearest = focus >= 0 && context ? atomicNeighbors(crystal, focus, focusOffset) : []
  const shell = focus >= 0 && context && (nearest.length > 0 || crystal.contacts?.kind === 'coordination')
  const focusNeighbors: PeriodicSite[] = [...nearest]
  for (const { from, to, offset } of periodic) {
    if (from === focus) focusNeighbors.push({ index: to, offset: add(offset, focusOffset) })
    if (to === focus) focusNeighbors.push({ index: from, offset: subtract(focusOffset, offset) })
    for (const site of tetrahedronSites) {
      if (site.index === from) focusNeighbors.push({ index: to, offset: add(offset, site.offset) })
    }
  }
  const atomRadius = crystal.nearest ? .22 * atomicNeighbors(crystal, 0)[0].distance : undefined
  const min = context ? -1 : 0
  const max = context ? 2 : 1
  const offsets = new Map(neighboringCells.map((offset) => [offset.join(','), offset]))
  if (focus >= 0 && context) {
    for (const { offset } of [...focusNeighbors, { offset: focusOffset }]) offsets.set(offset.join(','), offset)
  }

  for (const offset of offsets.values()) {
    crystal.basis.forEach(({ element, position }, index) => {
      const at = add(position, offset)
      const inFrame = inCell(at)
      if (!inFrame && !context) return
      const highlighted = focusNeighbors.some((site) => matches(site, index, offset)) ||
        tetrahedronSites.some((site) => matches(site, index, offset))
      const selected = index === focus && isOrigin(subtract(offset, focusOffset))
      const ion = ionSite(crystal, element)
      const visible = inFrame || highlighted || selected
      atoms.push({
        element, position: cart(at), radius: ion?.radius ?? atomRadius,
        ghost: helix || shell ? !highlighted && !selected : !visible,
        label: visible ? ion?.label ?? atomLabel(crystal.basis, index) : undefined, legend: ion?.label,
        index: visible ? index : undefined, offset, selected,
      })
    })

    for (const { from, to, offset: shift } of periodic) {
      const first = add(crystal.basis[from].position, offset)
      const last = add(crystal.basis[to].position, add(offset, shift))
      const visible = clipFractionalSegment(first, last, min, max)
      if (!visible) continue
      const inside = clipFractionalSegment(first, last)
      const selected = (from === focus && isOrigin(subtract(offset, focusOffset)))
        || (to === focus && isOrigin(subtract(add(offset, shift), focusOffset)))

      const append = (start: number, end: number, ghost: boolean) => {
        if (end - start < 1e-7) return
        bonds.push({
          from: cart(interpolate(first, last, start)), to: cart(interpolate(first, last, end)),
          order: crystal.contacts?.order ?? 1, ghost, selected,
          coordination: crystal.contacts?.kind === 'coordination',
        })
      }

      const onTetrahedron = tetrahedronSites.some((site) => matches(site, from, offset))
      if ((helix && !onTetrahedron) || (shell && !selected)) {
        append(visible.enter, visible.exit, true)
        continue
      }
      const showFull = selected || onTetrahedron
      if (showFull || !inside) {
        append(visible.enter, visible.exit, !showFull)
      } else {
        if (context) append(visible.enter, inside.enter, true)
        append(inside.enter, inside.exit, false)
        if (context) append(inside.exit, visible.exit, true)
      }
    }
  }

  if (nearest.length) {
    const from = cart(add(crystal.basis[focus].position, focusOffset))
    for (const { index, offset } of nearest) {
      bonds.push({ from, to: cart(add(crystal.basis[index].position, offset)), order: 1,
        ghost: false, selected: false, coordination: true, guide: true })
    }
  }
  const tetrahedra = tetrahedronSites.map(({ index, offset }) =>
    crystalNeighbors(crystal, periodic, index).map(({ position }) => cart(add(position, offset))))
  const frame = crystalFrame(crystal)
  return {
    atoms, bonds, tetrahedra, ...frame, view: helix ? 'helix' : undefined,
    radius: Math.max(frame.radius, ...tetrahedra.flat().map((p) => length(p) + .35),
      ...atoms.filter((atom) => !atom.ghost).map(({ position, element, radius }) =>
        length(position) + (radius ?? elementAppearance[element].radius))),
  }
}
