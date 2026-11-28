import {
  add, centeredCrystalPoint, isOrigin, length, neighboringCells, origin, subtract, toCartesian,
} from './geometry'
import { atomicNeighbors, type ModelAtom, type ModelBond, type RenderModel } from './renderModel'
import type { Crystal, Point3 } from './types'

// The basal translations subtend 120°. This is a hexagon in that basis.
const insideHexagon = (x: number, y: number, radius: number) =>
  Math.max(Math.abs(x), Math.abs(y), Math.abs(x - y)) <= radius + 1e-8
const basalHexagon: Point3[] = [[1, 0, 0], [1, 1, 0], [0, 1, 0], [-1, 0, 0], [-1, -1, 0], [0, -1, 0]]

export function buildClosePackedPrism(crystal: Crystal, context: boolean, activeSite = -1, activeOffset: Point3 = origin, layers = false): RenderModel {
  const cart = (point: Point3) => toCartesian(crystal.cell, subtract(point, [0, 0, .5]))
  const [first, second] = crystal.basis
  const middle = subtract(second.position, first.position)
  const centers: Point3[] = [
    ...basalHexagon, [0, 0, 0],
    ...basalHexagon.map(([x, y]): Point3 => [x, y, 1]), [0, 0, 1],
    ...neighboringCells.filter(([, , z]) => z === 0).map((tile) => add(middle, tile))
      .filter(([x, y]) => insideHexagon(x, y, 1)),
  ]
  const atomRadius = .24 * crystal.cell.a
  const element = first.element
  const key = (point: Point3) => point.map((value) => value.toFixed(6)).join(',')
  const centralKeys = new Set(centers.map(key))
  const nearbyCenters = context ? [-2, -1, 0, 1, 2].flatMap((x) =>
    [-2, -1, 0, 1, 2].flatMap((y) =>
      [-1, 0, 1].flatMap((z): Point3[] => [[x, y, z], add(middle, [x, y, z])])
    )
  ) : []
  const nearest = activeSite >= 0 && context ? atomicNeighbors(crystal, activeSite, activeOffset) : []
  const local = (index: number, offset: Point3) => subtract(add(crystal.basis[index].position, offset), first.position)
  const nearKeys = new Set(nearest.map(({ index, offset }) => key(local(index, offset))))
  const selectedKey = activeSite >= 0 ? key(local(activeSite, activeOffset)) : undefined
  const surroundings = nearbyCenters.filter((point) =>
    insideHexagon(point[0], point[1], 2) && point[2] >= -.5 && point[2] <= 1.5)
  const probeSites = nearest.map(({ index, offset }) => local(index, offset))
  if (selectedKey !== undefined && context) probeSites.push(local(activeSite, activeOffset))
  const images = new Map([...centers, ...surroundings, ...probeSites].map((point) => [key(point), point]))
  const atoms: ModelAtom[] = [...images.values()].map((center) => {
    const ghost = nearest.length > 0 ? !nearKeys.has(key(center)) && key(center) !== selectedKey : !centralKeys.has(key(center))
    const index = Math.abs(center[2] % 1) > 1e-7 ? 1 : 0
    const translation = index === 1 ? subtract(center, middle) : center
    const offset: Point3 = [Math.round(translation[0]), Math.round(translation[1]), Math.round(translation[2])]
    const layer = index === 0 ? 'A 层' : 'B 层'
    return {
      element, position: cart(center), radius: atomRadius, ghost,
      color: layers && index === 1 ? '#e6a351' : undefined, legend: layers ? layer : undefined,
      index: ghost ? undefined : index, offset,
      selected: !ghost && index === activeSite && isOrigin(subtract(offset, activeOffset)),
      label: ghost ? undefined : layers ? layer : element,
    }
  })
  const edges: [Point3, Point3][] = basalHexagon.flatMap((point, i) => {
    const next = basalHexagon[(i + 1) % 6]
    const top = add(point, [0, 0, 1])
    return [
      [cart(point), cart(next)],
      [cart(top), cart(add(next, [0, 0, 1]))],
      [cart(point), cart(top)],
    ]
  })
  const bonds: ModelBond[] = nearest.map(({ index, offset }) => ({
    from: cart(local(activeSite, activeOffset)), to: cart(local(index, offset)), order: 1,
    ghost: false, selected: false, coordination: true, guide: true,
  }))
  return {
    atoms, bonds, edges, axes: [], view: 'packing',
    radius: Math.max(...atoms.filter((atom) => !atom.ghost).map(({ position }) => length(position))) + atomRadius,
  }
}

export function buildGraphiteLayers(crystal: Crystal, context: boolean, activeSite = -1, activeOffset: Point3 = origin): RenderModel {
  const cart = (point: Point3) => centeredCrystalPoint(crystal, point)
  const layers = context ? [-1, 0, 1] : [0]
  const nodes = [-3, -2, -1, 0, 1, 2, 3].flatMap((x) => [-3, -2, -1, 0, 1, 2, 3].flatMap((y) =>
    layers.flatMap((z) => crystal.basis.map(({ position }, i) => ({
      id: `${x},${y},${z},${i}`, index: i, offset: [x, y, z] as Point3,
      point: add(position, [x, y, z]),
    })))))
  const atoms = new Map<string, ModelAtom>()
  const bonds = new Map<string, ModelBond>()
  const extent = context ? 2 : 1
  const horizontal = context ? [-2, -1, 0, 1, 2] : [-1, 0, 1]
  const cells: Point3[] = horizontal.flatMap((x) => horizontal
    .map((y): Point3 => [x, y, 0])).filter(([x, y]) => insideHexagon(x, y, extent))
  const bondLength = crystal.cell.a / Math.sqrt(3)

  // The third sublattice in each basal plane gives the centers of its rings.
  const centers: Point3[] = layers.flatMap((z) => [[2 / 3, 1 / 3, .25 + z], [1 / 3, 2 / 3, .75 + z]] as Point3[])
  for (const center of centers) {
    const otherLayer = center[2] !== .75
    for (const tile of cells) {
      const ghost = otherLayer || !insideHexagon(tile[0], tile[1], 1)
      const midpoint = add(center, tile)
      const selected = !ghost && tile[0] === 0 && tile[1] === 0
      const ring = nodes.filter(({ point }) => point[2] === center[2])
        .map(({ id, index, offset, point }) => ({ id, index, offset, point, delta: toCartesian(crystal.cell, subtract(point, midpoint)) }))
        .filter(({ delta }) => Math.abs(length(delta) - bondLength) < 1e-7)
        .sort((a, b) => Math.atan2(a.delta[2], a.delta[0]) - Math.atan2(b.delta[2], b.delta[0]))
      for (let i = 0; i < ring.length; i += 1) {
        const atom = ring[i]
        const next = ring[(i + 1) % ring.length]
        const from = cart(atom.point)
        const to = cart(next.point)
        const previous = atoms.get(atom.id)
        const faded = ghost && (previous?.ghost ?? true)
        atoms.set(atom.id, {
          element: 'C', position: from, radius: .24, ghost: faded,
          index: faded ? undefined : atom.index, offset: atom.offset,
          selected: !faded && atom.index === activeSite && isOrigin(subtract(atom.offset, activeOffset)),
          label: faded ? undefined : 'C',
        })
        const key = [atom.id, next.id].sort().join(':')
        const previousBond = bonds.get(key)
        bonds.set(key, {
          from, to, order: 1,
          ghost: ghost && (previousBond?.ghost ?? true),
          selected: selected || (previousBond?.selected ?? false),
        })
      }
    }
  }
  const positions = [...atoms.values()]
  return {
    atoms: positions, bonds: [...bonds.values()], edges: [], axes: [], view: 'layers',
    radius: Math.max(...positions.filter((atom) => !atom.ghost || !context).map(({ position }) => length(position))) + .27,
  }
}
