import {
  add, atomLabel, centeredCrystalPoint, inCell, isOrigin, length, nearestSites, neighboringCells,
  orientedMolecule, origin, scale, subtract, toCartesian, wrapFraction, type PeriodicBond, type PeriodicSite,
} from './geometry'
import { crystalFrame, elementAppearance, type ModelAtom, type ModelBond, type RenderModel } from './renderModel'
import type { Crystal, CrystalPacking, Point3 } from './types'

type Species = CrystalPacking['species'][number]

export interface PackedParticle {
  sites: PeriodicSite[]
  bonds: [number, number][]
  center: Point3
  anchor: PeriodicSite
  species: Species
}

// Follow only the covalent graph, unwrapping every complete molecule or ion.
// Atom indexes still address the original periodic basis in every view.
export function packedParticles(crystal: Crystal, bonds: readonly PeriodicBond[]): PackedParticle[] {
  if (!crystal.packing) return []
  const packing = crystal.packing
  const adjacent = crystal.basis.map((): PeriodicSite[] => [])
  for (const { from, to, offset } of bonds) {
    adjacent[from].push({ index: to, offset })
    adjacent[to].push({ index: from, offset: scale(offset, -1) })
  }
  const visited = new Set<number>()
  const particles: PackedParticle[] = []
  for (let start = 0; start < crystal.basis.length; start += 1) {
    if (visited.has(start)) continue
    const sites: PeriodicSite[] = [{ index: start, offset: origin }]
    const local = new Map([[start, 0]])
    visited.add(start)
    for (const site of sites) {
      for (const neighbor of adjacent[site.index]) {
        if (local.has(neighbor.index)) continue
        visited.add(neighbor.index)
        local.set(neighbor.index, sites.length)
        sites.push({ index: neighbor.index, offset: add(site.offset, neighbor.offset) })
      }
    }
    const points = sites.map(({ index, offset }) => add(crystal.basis[index].position, offset))
    const from = crystal.contacts?.from
    const centers = from !== crystal.contacts?.to
      ? sites.flatMap((site, i) => crystal.basis[site.index].element === from ? [i] : []) : []
    const center = centers.length === 1 ? points[centers[0]] : scale(points.reduce(add, origin), 1 / points.length)
    const snap = (value: number) => Math.abs(value - Math.round(value)) < 1e-8 ? Math.round(value) : value
    const snapped: Point3 = [snap(center[0]), snap(center[1]), snap(center[2])]
    const translation = subtract(snapped, wrapFraction(snapped))
    const normalized = sites.map((site) => ({ ...site, offset: subtract(site.offset, translation) }))
    const edges: [number, number][] = []
    for (const { from, to } of bonds) {
      const first = local.get(from)
      const last = local.get(to)
      if (first !== undefined && last !== undefined) edges.push([first, last])
    }
    particles.push({
      sites: normalized, center: subtract(snapped, translation), bonds: edges,
      anchor: normalized[centers.length === 1 ? centers[0] : 0],
      species: packing.species[sites.length],
    })
  }
  return particles
}

export function particleNeighbors(crystal: Crystal, particles: readonly PackedParticle[], index: number, offset: Point3 = origin) {
  const particle = particles[index]
  return nearestSites(crystal.cell, particles.map(({ center }) => center), add(particle.center, offset),
    crystal.packing?.nearest ?? 0, (i) => crystal.packing?.particle !== '离子' || particles[i].species !== particle.species)
}

export function selectedParticle(particles: readonly PackedParticle[], site: PeriodicSite) {
  for (let i = 0; i < particles.length; i += 1) {
    const member = particles[i].sites.find(({ index }) => index === site.index)
    if (member) return { index: i, offset: subtract(site.offset, member.offset) }
  }
  return null
}

function shortHydrogenBond(crystal: Crystal, from: PackedParticle, to: PackedParticle, offset: Point3, neighborOffset: Point3): [Point3, Point3] {
  const first = add(from.center, offset)
  const last = add(to.center, neighborOffset)
  for (const [donor, tile, acceptor] of [[from, offset, last], [to, neighborOffset, first]] as const) {
    const hydrogen = donor.sites.find((site) => crystal.basis[site.index].element === 'H' &&
      length(toCartesian(crystal.cell, subtract(add(crystal.basis[site.index].position, add(site.offset, tile)), acceptor))) < 2.0)
    if (hydrogen) return [add(crystal.basis[hydrogen.index].position, add(hydrogen.offset, tile)), acceptor]
  }
  return [first, last]
}

export function buildPackedModel(crystal: Crystal, particles: readonly PackedParticle[], options: {
  centers?: boolean
  context?: boolean
  focus?: PeriodicSite | null
  isolated?: number
}): RenderModel {
  const { centers, context, focus, isolated } = options
  const packing = crystal.packing!
  const chosen = focus ? selectedParticle(particles, focus) : null
  const neighbors = chosen && packing.nearest ? particleNeighbors(crystal, particles, chosen.index, chosen.offset) : []
  const sameSite = (first: PeriodicSite | null | undefined, index: number, offset: Point3) =>
    first?.index === index && isOrigin(subtract(first.offset, offset))
  const cart = (point: Point3) => centeredCrystalPoint(crystal, point)
  const atoms: ModelAtom[] = []
  const bonds: ModelBond[] = []
  const frame = crystalFrame(crystal)
  const showSingle = isolated !== undefined
  const draw = (particle: PackedParticle, tile: Point3, ghost: boolean, selected: boolean, marker: boolean) => {
    const { center, anchor, sites, species } = particle
    const element = crystal.basis[anchor.index].element
    const color = species.color
    if (marker) {
      atoms.push({
        element, color, legend: species.label, position: cart(add(center, tile)), ghost, selected,
        radius: Math.max(.33, Math.min(crystal.cell.a, crystal.cell.b, crystal.cell.c) * (sites.length === 60 ? .12 : .09)),
        index: ghost ? undefined : anchor.index, offset: add(anchor.offset, tile), label: ghost ? undefined : species.label,
      })
      return
    }
    const positions = sites.map(({ index, offset }) => {
      const at = add(crystal.basis[index].position, add(offset, tile))
      return { element: crystal.basis[index].element, position: showSingle ? toCartesian(crystal.cell, at) : cart(at) }
    })
    const display = showSingle && positions.length > 1 ? orientedMolecule(positions) : positions
    display.forEach(({ element: symbol, position }, i) => {
      const { index, offset } = sites[i]
      const image = add(offset, tile)
      const isAnchor = index === anchor.index
      atoms.push({
        element: symbol, position, ghost, index: ghost ? undefined : index, offset: image,
        color: isAnchor && packing.particle === '离子' ? color : undefined,
        legend: isAnchor && packing.particle === '离子' ? species.label : undefined,
        label: ghost ? undefined : isAnchor && packing.particle === '离子' ? species.label : atomLabel(crystal.basis, index),
        selected: sameSite(focus, index, image) || (!showSingle && selected && isAnchor),
      })
    })
    for (const [from, to] of particle.bonds) {
      bonds.push({ from: display[from].position, to: display[to].position,
        order: crystal.contacts?.order ?? 1, ghost, selected: !showSingle && selected })
    }
  }
  if (showSingle) {
    draw(particles[isolated], origin, false, false, false)
    if (atoms.length === 1) atoms[0].position = origin
    return { atoms, bonds, edges: [], axes: [], view: 'particle', radius: Math.max(1.1,
      ...atoms.map(({ position, element }) => length(position) + elementAppearance[element].radius)) }
  }

  const images = new Map<string, PeriodicSite>()
  const imageKey = (index: number, offset: Point3) => `${index}/${offset.join(',')}`
  for (const tile of neighboringCells) {
    particles.forEach((particle, index) => {
      const center = add(particle.center, tile)
      if (inCell(center) || context) images.set(imageKey(index, tile), { index, offset: tile })
    })
  }
  for (const image of chosen ? [chosen, ...neighbors] : neighbors) images.set(imageKey(image.index, image.offset), image)
  for (const { index, offset } of images.values()) {
    const particle = particles[index]
    const selected = sameSite(chosen, index, offset)
    const near = neighbors.some((neighbor) => sameSite(neighbor, index, offset))
    const ghost = !selected && !near && (neighbors.length > 0 || !inCell(add(particle.center, offset)))
    // Beyond the cell, large cages and rings are represented by their centers.
    draw(particle, offset, ghost, selected, !!centers || (ghost && particle.sites.length >= 8))
  }
  if (chosen) {
    const first = particles[chosen.index]
    for (const neighbor of neighbors) {
      const last = particles[neighbor.index]
      const [from, to] = packing.hydrogenBonds && !centers
        ? shortHydrogenBond(crystal, first, last, chosen.offset, neighbor.offset)
        : [add(first.center, chosen.offset), add(last.center, neighbor.offset)]
      bonds.push({ from: cart(from), to: cart(to), order: 1, ghost: false,
        selected: false, coordination: true, guide: true })
    }
  }
  return { ...frame, atoms, bonds, view: centers ? 'centers' : undefined,
    radius: Math.max(frame.radius, ...atoms.filter((atom) => !atom.ghost).map(({ position, radius, element }) =>
      length(position) + (radius ?? elementAppearance[element].radius))) }
}
