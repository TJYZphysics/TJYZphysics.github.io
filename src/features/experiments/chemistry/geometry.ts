import type { Crystal, Point3 } from './types'

const EPSILON = 1e-8
export const origin: Point3 = [0, 0, 0]
export const add = (a: Point3, b: Point3): Point3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const subtract = (a: Point3, b: Point3): Point3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Point3, s: number): Point3 => [s * a[0], s * a[1], s * a[2]]
export const length = (a: Point3) => Math.hypot(...a)
const dot = (a: Point3, b: Point3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Point3, b: Point3): Point3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Point3) => scale(a, 1 / length(a))
export const interpolate = (a: Point3, b: Point3, t: number) => add(a, scale(subtract(b, a), t))
export const subscript = (value: string) => value.replace(/\d/g, (digit) => '₀₁₂₃₄₅₆₇₈₉'[Number(digit)])

export const neighboringCells: Point3[] = [-1, 0, 1].flatMap((x) =>
  [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Point3 => [x, y, z])))

export const isOrigin = (p: Point3) => p.every((v) => v === 0)
export const inCell = (p: Point3) => p.every((v) => v >= -EPSILON && v <= 1 + EPSILON)

function latticeAxes({ a, b, c, alpha = 90, beta = 90, gamma }: Crystal['cell']): [Point3, Point3, Point3] {
  const cosAlpha = alpha === 90 ? 0 : Math.cos(alpha * Math.PI / 180)
  const cosBeta = beta === 90 ? 0 : Math.cos(beta * Math.PI / 180)
  const cosGamma = gamma === 90 ? 0 : Math.cos(gamma * Math.PI / 180)
  const sinGamma = Math.sin(gamma * Math.PI / 180)
  const cz = (cosAlpha - cosGamma * cosBeta) / sinGamma
  // The viewer is Y-up, with the basal plane in XZ.
  return [[a, 0, 0], [b * cosGamma, 0, -b * sinGamma],
    [c * cosBeta, c * Math.sqrt(1 - cosBeta ** 2 - cz ** 2), -c * cz]]
}

export function toCartesian(cell: Crystal['cell'], [u, v, w]: Point3): Point3 {
  const [a, b, c] = latticeAxes(cell)
  return add(add(scale(a, u), scale(b, v)), scale(c, w))
}

export function fromCartesian(cell: Crystal['cell'], [x, y, z]: Point3): Point3 {
  const [a, b, c] = latticeAxes(cell)
  const w = y / c[1]
  const v = (z - w * c[2]) / b[2]
  return [(x - v * b[0] - w * c[0]) / a[0], v, w]
}

export const wrapFraction = ([x, y, z]: Point3): Point3 =>
  [x - Math.floor(x), y - Math.floor(y), z - Math.floor(z)]

export interface PeriodicSite {
  index: number
  offset: Point3
}

export function nearestSites(cell: Crystal['cell'], positions: readonly Point3[], center: Point3, count: number,
  accepts: (index: number) => boolean = () => true) {
  const [x, y, z] = center.map((value) => Math.floor(value + EPSILON))
  return positions.flatMap((position, index) => accepts(index) ? neighboringCells.map((tile) => {
    const offset = add(tile, [x, y, z])
    const distance = length(toCartesian(cell, subtract(add(position, offset), center)))
    return { index, offset, distance }
  }) : []).filter(({ distance }) => distance > EPSILON)
    .sort((a, b) => a.distance - b.distance).slice(0, count)
}

export function angleDegrees(first: Point3, center: Point3, last: Point3) {
  const u = subtract(first, center)
  const v = subtract(last, center)
  const cosine = dot(u, v) / (length(u) * length(v))
  return Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI
}

export interface PeriodicBond {
  from: number
  to: number
  offset: Point3
  distance: number
}

export function periodicBonds(crystal: Pick<Crystal, 'basis' | 'cell' | 'contacts'>): PeriodicBond[] {
  const rule = crystal.contacts
  if (!rule) return []

  const result: PeriodicBond[] = []
  const cartesianSites = crystal.basis.map(({ position }) => toCartesian(crystal.cell, position))
  const translations = neighboringCells.map((offset) => ({ offset, position: toCartesian(crystal.cell, offset) }))
  crystal.basis.forEach((first, from) => {
    if (first.element !== rule.from) return
    crystal.basis.forEach((last, to) => {
      if (last.element !== rule.to || (rule.from === rule.to && to < from)) return
      const separation = subtract(cartesianSites[to], cartesianSites[from])
      for (const { offset, position } of translations) {
        // Identical elements can describe the same edge from either end.
        if (from === to && (offset.find((n) => n !== 0) ?? 0) <= 0) continue
        const distance = length(add(separation, position))
        if (distance < rule.cutoff && distance > EPSILON) {
          result.push({ from, to, offset, distance })
        }
      }
    })
  })
  return result
}

export function crystalNeighbors(crystal: Crystal, bonds: PeriodicBond[], index: number) {
  const neighbors: { element: string; position: Point3 }[] = []
  for (const { from, to, offset } of bonds) {
    if (from === index) neighbors.push({
      element: crystal.basis[to].element,
      position: add(crystal.basis[to].position, offset),
    })
    if (to === index) neighbors.push({
      element: crystal.basis[from].element,
      position: subtract(crystal.basis[from].position, offset),
    })
  }
  return neighbors
}

// Return the parameter interval where a bond intersects a cell. The same
// interval draws both the clipped view and the continuous periodic view.
export function clipFractionalSegment(first: Point3, last: Point3, min = 0, max = 1) {
  let enter = 0
  let exit = 1
  for (let i = 0; i < 3; i += 1) {
    const delta = last[i] - first[i]
    if (Math.abs(delta) < EPSILON) {
      if (first[i] < min - EPSILON || first[i] > max + EPSILON) return null
      continue
    }
    const start = (min - first[i]) / delta
    const end = (max - first[i]) / delta
    enter = Math.max(enter, Math.min(start, end))
    exit = Math.min(exit, Math.max(start, end))
    if (exit - enter < EPSILON) return null
  }
  return { enter, exit }
}

export function atomLabel(atoms: Crystal['basis'], index: number) {
  const { element } = atoms[index]
  const ordinal = atoms.slice(0, index + 1).filter((atom) => atom.element === element).length
  return element + subscript(String(ordinal))
}

function moleculeCenter(atoms: Crystal['basis']): Point3 {
  const [xs, ys, zs] = [0, 1, 2].map((axis) => {
    const values = atoms.map(({ position }) => position[axis])
    return (Math.min(...values) + Math.max(...values)) / 2
  })
  return [xs, ys, zs]
}

// Put the longest axis across the viewport. Use the point furthest off that
// axis for the second direction, so planar molecules open face-on.
export function orientedMolecule(atoms: Crystal['basis']) {
  let longest = 0
  let base = atoms[0].position
  let direction: Point3 = [1, 0, 0]
  atoms.forEach((atom, i) => {
    for (const other of atoms.slice(i + 1)) {
      const axis = subtract(other.position, atom.position)
      const distance = length(axis)
      if (distance > longest) {
        longest = distance
        base = atom.position
        direction = axis
      }
    }
  })
  const horizontal = unit(direction)
  let side: Point3 = origin
  for (const { position } of atoms) {
    const relative = subtract(position, base)
    const perpendicular = subtract(relative, scale(horizontal, dot(horizontal, relative)))
    if (length(perpendicular) > length(side)) side = perpendicular
  }
  if (length(side) < EPSILON) {
    const up: Point3 = Math.abs(horizontal[1]) < .9 ? [0, 1, 0] : [0, 0, 1]
    side = subtract(up, scale(horizontal, dot(horizontal, up)))
  }
  const vertical = unit(side)
  const normal = cross(horizontal, vertical)
  const rotated = atoms.map(({ element, position }) => ({
    element,
    position: [dot(position, horizontal), dot(position, vertical), dot(position, normal)] as Point3,
  }))
  const center = moleculeCenter(rotated)
  return rotated.map(({ element, position }) => ({ element, position: subtract(position, center) }))
}

export const crystalCenter: Point3 = [.5, .5, .5]
export const centeredCrystalPoint = (crystal: Crystal, point: Point3) =>
  toCartesian(crystal.cell, subtract(point, crystalCenter))
