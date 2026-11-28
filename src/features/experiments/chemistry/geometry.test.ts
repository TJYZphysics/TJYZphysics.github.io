import { describe, expect, it } from 'vitest'
import { crystals, silicaTeachingModel } from './crystals'
import { buildClosePackedPrism, buildGraphiteLayers } from './crystalViews'
import { buildPackedModel, packedParticles, particleNeighbors } from './crystalParticles'
import { add, angleDegrees, centeredCrystalPoint, clipFractionalSegment, crystalNeighbors, isOrigin, length, neighboringCells, periodicBonds, subtract, toCartesian } from './geometry'
import { molecules } from './molecules'
import { atomicNeighbors, buildCrystalModel, buildMoleculeModel, elementAppearance, quartzHelix } from './renderModel'
import { chiralCarbonIndices, crystalAngles, describeSite, firstMolecularSite, molecularAngles, molecularBondCounts } from './structureAnalysis'

describe('chemistry structures', () => {
  it('keeps a connected, formula-matched 3D molecular model for each catalogue entry', () => {
    const catalogue = [...crystals, ...molecules]
    expect(new Set(catalogue.map(({ id }) => id)).size).toBe(catalogue.length)
    expect(catalogue.length).toBeGreaterThanOrEqual(50)
    for (const molecule of molecules) {
      const expectElements = [...molecule.formula.matchAll(/([A-Z][a-z]?)(\d*)/g)]
        .flatMap(([, symbol, count]) => Array<string>(Number(count || 1)).fill(symbol)).sort()
      expect(molecule.atoms.map(({ element }) => element).sort(), molecule.id).toEqual(expectElements)
      const connected = new Set<number>([0])
      for (let i = 0; i < molecule.atoms.length; i += 1) {
        for (const { from, to, order } of molecule.bonds) {
          expect([1, 1.5, 2, 3]).toContain(order)
          if (connected.has(from) || connected.has(to)) {
            connected.add(from)
            connected.add(to)
          }
        }
      }
      expect(connected.size, molecule.id).toBe(molecule.atoms.length)
      for (const { position, element } of molecule.atoms) {
        expect(position.every(Number.isFinite), molecule.id).toBe(true)
        expect(elementAppearance[element], molecule.id).toBeDefined()
      }
    }
  })

  it('traces the twelve quartz Si–O bonds and all oxygen bridges across the periodic cell', () => {
    const quartz = crystals[0]
    const bonds = periodicBonds(quartz)
    expect(bonds).toHaveLength(12)
    expect(bonds.some(({ offset }) => !isOrigin(offset))).toBe(true)
    quartz.basis.forEach(({ element }, i) => {
      expect(crystalNeighbors(quartz, bonds, i)).toHaveLength(element === 'Si' ? 4 : 2)
    })
    expect(bonds.every(({ distance }) => distance > 1.60 && distance < 1.63)).toBe(true)
    const [tetrahedral, bridge] = crystalAngles(quartz, bonds)
    expect(tetrahedral.label).toBe('O–Si–O')
    expect(tetrahedral.range?.[0]).toBeGreaterThan(108)
    expect(tetrahedral.range?.[1]).toBeLessThan(112)
    expect(bridge.label).toBe('Si–O–Si')
    expect(bridge.degrees).toBeGreaterThan(142)
    expect(bridge.degrees).toBeLessThan(147)
  })

  it('draws only the central cell at first and follows all four full bonds during counting', () => {
    const quartz = crystals[0]
    const bonds = periodicBonds(quartz)
    const single = buildCrystalModel(quartz, bonds, false)
    expect(single.atoms).toHaveLength(9)
    expect(single.atoms.some(({ ghost }) => ghost)).toBe(false)
    expect(single.edges).toHaveLength(12)
    const context = buildCrystalModel(quartz, bonds, true, 0)
    expect(context.atoms.some(({ ghost }) => ghost)).toBe(true)
    const selected = context.bonds.filter((bond) => bond.selected)
    expect(selected).toHaveLength(4)
    expect(selected.every(({ from, to }) => length(subtract(from, to)) > 1.60)).toBe(true)
    expect(clipFractionalSegment([-.25, .5, .5], [1.25, .5, .5])).toEqual({
      enter: 1 / 6, exit: 5 / 6,
    })
    expect(clipFractionalSegment([-.25, 2, .5], [1.25, 2, .5])).toBeNull()
  })

  it('counts each same-element edge once and returns common ionic coordination totals', () => {
    const expected: Record<string, number> = {
      quartz: 12, 'sodium-chloride': 24, 'cesium-chloride': 8, 'calcium-fluoride': 32, 'magnesium-oxide': 24,
      diamond: 16, graphite: 6, silicon: 16, 'dry-ice': 8, copper: 0, iron: 0, magnesium: 0,
      'zinc-blende': 16, wurtzite: 8, 'silicon-carbide': 16, 'potassium-chloride': 24,
      'sodium-oxide': 32, rutile: 12, 'iodine-crystal': 4, aluminum: 0, 'silica-network': 32,
      'lithium-fluoride': 24, 'sodium-fluoride': 24, 'potassium-bromide': 24, 'silver-chloride': 24,
      'calcium-oxide': 24, cuprite: 8, 'zinc-oxide': 8, 'magnesium-fluoride': 12, 'tin-dioxide': 12,
      silver: 0, gold: 0, nickel: 0, 'sodium-metal': 0, tungsten: 0, 'zinc-metal': 0, 'titanium-metal': 0,
      'fullerene-crystal': 360, 'white-phosphorus': 36, 'orthorhombic-sulfur': 128, 'ammonium-chloride': 4,
      'phosphorus-pentachloride': 20, 'helium-crystal': 0, 'argon-crystal': 0, 'ice-ih': 8,
    }
    for (const crystal of crystals) {
      const bonds = periodicBonds(crystal)
      expect(bonds, crystal.id).toHaveLength(expected[crystal.id])
      const rule = crystal.contacts
      if (!rule) continue
      for (const element of new Set([rule.from, rule.to])) {
        const indexes = crystal.basis.flatMap((atom, index) => atom.element === element ? [index] : [])
        if (crystal.id === 'phosphorus-pentachloride' && element === 'P') {
          expect(indexes.map((index) => crystalNeighbors(crystal, bonds, index).length).sort()).toEqual([4, 4, 6, 6])
          continue
        }
        const neighbors = expected[crystal.id] * (rule.from === rule.to ? 2 : 1) / indexes.length
        for (const index of indexes) expect(crystalNeighbors(crystal, bonds, index), crystal.id).toHaveLength(neighbors)
      }
    }
  })

  it('preserves stoichiometry and valid atom positions in every crystal cell', () => {
    for (const crystal of crystals) {
      const elements = [...crystal.formula.matchAll(/([A-Z][a-z]?)(\d*)/g)]
      const [firstElement, firstCount] = [elements[0][1], Number(elements[0][2] || 1)]
      const units = crystal.basis.filter(({ element }) => element === firstElement).length / firstCount
      expect(Number.isInteger(units), crystal.id).toBe(true)
      for (const [, element, count] of elements) {
        expect(crystal.basis.filter((atom) => atom.element === element), crystal.id).toHaveLength(units * Number(count || 1))
      }
      const coordinates = crystal.basis.map(({ position, element }) => {
        expect(position.every((value) => Number.isFinite(value) && value >= 0 && value < 1), crystal.id).toBe(true)
        expect(elementAppearance[element], crystal.id).toBeDefined()
        return position.map((value) => value.toFixed(6)).join(',')
      })
      expect(new Set(coordinates).size, crystal.id).toBe(crystal.basis.length)
    }
  })

  it('counts the idealized silica network and highlights bonds from either Si or O', () => {
    const bonds = periodicBonds(silicaTeachingModel)
    expect(silicaTeachingModel.basis.filter(({ element }) => element === 'Si')).toHaveLength(8)
    expect(silicaTeachingModel.basis.filter(({ element }) => element === 'O')).toHaveLength(16)
    expect(bonds).toHaveLength(32)
    silicaTeachingModel.basis.forEach(({ element }, index) => {
      expect(crystalNeighbors(silicaTeachingModel, bonds, index)).toHaveLength(element === 'Si' ? 4 : 2)
    })
    const single = buildCrystalModel(silicaTeachingModel, bonds, false)
    expect(single.atoms.filter(({ element }) => element === 'Si')).toHaveLength(18)
    expect(single.atoms.filter(({ element }) => element === 'O')).toHaveLength(16)
    expect(single.atoms.some(({ ghost }) => ghost)).toBe(false)
    expect(buildCrystalModel(silicaTeachingModel, bonds, true, 0).bonds.filter(({ selected }) => selected)).toHaveLength(4)
    expect(buildCrystalModel(silicaTeachingModel, bonds, true, 8).bonds.filter(({ selected }) => selected)).toHaveLength(2)
    const corner = buildCrystalModel(silicaTeachingModel, bonds, true, 0, false, [1, 0, 0])
    const selectedAtoms = corner.atoms.filter(({ selected }) => selected)
    expect(selectedAtoms).toHaveLength(1)
    expect(selectedAtoms[0].position).toEqual(centeredCrystalPoint(silicaTeachingModel, [1, 0, 0]))
    expect(corner.bonds.filter(({ selected }) => selected)).toHaveLength(4)
    const angles = crystalAngles(silicaTeachingModel, bonds)
    expect(angles.find(({ label }) => label === 'O–Si–O')?.degrees).toBeCloseTo(109.471, 3)
    expect(angles.find(({ label }) => label === 'Si–O–Si')?.degrees).toBeCloseTo(180, 5)
  })

  it('draws graphite as connected six-membered rings with three neighbors per interior carbon', () => {
    const graphite = crystals.find(({ id }) => id === 'graphite')!
    const model = buildGraphiteLayers(graphite, false)
    const ring = model.bonds.filter(({ selected }) => selected)
    expect(ring).toHaveLength(6)
    const key = (position: readonly number[]) => position.map((value) => value.toFixed(6)).join(',')
    const ringDegrees = new Map<string, number>()
    const degrees = new Map<string, number>()
    for (const { from, to, selected } of model.bonds) {
      expect(length(subtract(from, to))).toBeCloseTo(graphite.cell.a / Math.sqrt(3), 5)
      for (const point of [from, to]) {
        const id = key(point)
        degrees.set(id, (degrees.get(id) ?? 0) + 1)
        if (selected) ringDegrees.set(id, (ringDegrees.get(id) ?? 0) + 1)
      }
    }
    expect(ringDegrees.size).toBe(6)
    expect([...ringDegrees.values()]).toEqual(Array(6).fill(2))
    expect(Math.max(...degrees.values())).toBe(3)
    expect(model.atoms.some(({ ghost }) => ghost)).toBe(true)
  })

  it('draws the conventional HCP prism with seven, three and seven atom positions', () => {
    const magnesium = crystals.find(({ id }) => id === 'magnesium')!
    const model = buildClosePackedPrism(magnesium, false)
    expect(model.atoms).toHaveLength(17)
    expect(model.atoms.filter(({ position }) => Math.abs(position[1]) < 1e-7)).toHaveLength(3)
    expect(model.atoms.filter(({ position }) => position[1] > 1)).toHaveLength(7)
    expect(model.atoms.filter(({ position }) => position[1] < -1)).toHaveLength(7)
    expect(model.edges).toHaveLength(18)
    expect(buildClosePackedPrism(magnesium, true).atoms.filter(({ ghost }) => ghost).length).toBeGreaterThan(17)
  })

  it('keeps complete linear CO2 molecules at all dry-ice corner and face sites', () => {
    const dryIce = crystals.find(({ id }) => id === 'dry-ice')!
    const particles = packedParticles(dryIce, periodicBonds(dryIce))
    const model = buildPackedModel(dryIce, particles, {})
    const carbons = model.atoms.filter(({ element }) => element === 'C')
    expect(carbons).toHaveLength(14)
    expect(model.atoms.filter(({ element }) => element === 'O')).toHaveLength(28)
    for (const carbon of carbons) {
      const bonds = model.bonds.filter(({ from }) => length(subtract(from, carbon.position)) < 1e-7)
      expect(bonds).toHaveLength(2)
      expect(bonds.every(({ from, to }) => Math.abs(length(subtract(from, to)) - 1.155) < 1e-7)).toBe(true)
      expect(angleDegrees(bonds[0].to, carbon.position, bonds[1].to)).toBeCloseTo(180, 5)
    }
  })

  it('keeps whole I2 pairs when their molecular centers lie on cell boundaries', () => {
    const iodine = crystals.find(({ id }) => id === 'iodine-crystal')!
    const model = buildPackedModel(iodine, packedParticles(iodine, periodicBonds(iodine)), {})
    expect(model.atoms).toHaveLength(28)
    expect(model.bonds).toHaveLength(14)
    expect(model.bonds.every(({ from, to }) => length(subtract(from, to)) > 2.65 && length(subtract(from, to)) < 2.8)).toBe(true)
    expect(model.atoms.some(({ ghost }) => ghost)).toBe(false)
  })

  it('closes the new intraparticle graphs and switches from periodic packing to isolated 3D structure', () => {
    const expected = [
      ['fullerene-crystal', 4, [60, 90], [12]],
      ['white-phosphorus', 6, [4, 6], []],
      ['orthorhombic-sulfur', 16, [8, 8], []],
      ['ammonium-chloride', 2, [5, 4], [8]],
      ['phosphorus-pentachloride', 4, [5, 4], [8]],
      ['ice-ih', 4, [3, 2], [4]],
    ] as const
    for (const [id, count, [size, edges], [near]] of expected) {
      const crystal = crystals.find((item) => item.id === id)!
      const particles = packedParticles(crystal, periodicBonds(crystal))
      expect(particles, id).toHaveLength(count)
      expect(particles.flatMap(({ sites }) => sites).map(({ index }) => index).sort((a, b) => a - b)).toEqual(crystal.basis.map((_, i) => i))
      const index = particles.findIndex((unit) => unit.sites.length === size)
      const unit = particles[index]
      expect(unit.bonds, id).toHaveLength(edges)
      const cutout = buildPackedModel(crystal, particles, { isolated: index })
      expect(cutout.atoms, id).toHaveLength(size)
      expect(cutout.bonds, id).toHaveLength(edges)
      expect(cutout.edges).toHaveLength(0)
      if (near) {
        const model = buildPackedModel(crystal, particles, { centers: true, context: true, focus: unit.anchor })
        expect(model.bonds.filter(({ guide }) => guide), id).toHaveLength(near)
        expect(model.bonds.filter(({ guide }) => !guide), id).toHaveLength(0)
      }
    }
  })

  it('spaces the idealized phosphorus chloride ions without overlapping chlorine sites', () => {
    const crystal = crystals.find(({ id }) => id === 'phosphorus-pentachloride')!
    const particles = packedParticles(crystal, periodicBonds(crystal))
    const sites = particles.map(({ sites }) => sites.flatMap(({ index, offset }) =>
      crystal.basis[index].element === 'Cl' ? [add(crystal.basis[index].position, offset)] : []))
    const distances = sites.flatMap((group, i) => sites.slice(i + 1).flatMap((other) =>
      group.flatMap((first) => other.flatMap((last) => neighboringCells.map((tile) =>
        length(toCartesian(crystal.cell, subtract(add(last, tile), first))))))))
    expect(Math.min(...distances)).toBeCloseTo(3.44, 2)
  })

  it('keeps intermolecular distances and hydrogen bonds distinct from covalent bonds', () => {
    const dryIce = crystals.find(({ id }) => id === 'dry-ice')!
    const particles = packedParticles(dryIce, periodicBonds(dryIce))
    const neighbors = particleNeighbors(dryIce, particles, 0)
    expect(neighbors).toHaveLength(12)
    expect(neighbors.every(({ distance }) => Math.abs(distance - dryIce.cell.a / Math.sqrt(2)) < 1e-7)).toBe(true)
    const focus = { index: particles[0].anchor.index, offset: add(particles[0].anchor.offset, [2, 0, 0]) }
    const shell = buildPackedModel(dryIce, particles, { centers: true, context: true, focus })
    expect(shell.atoms.filter(({ ghost }) => !ghost)).toHaveLength(13)
    expect(shell.atoms.filter(({ selected }) => selected)).toHaveLength(1)

    const ice = crystals.find(({ id }) => id === 'ice-ih')!
    const waters = packedParticles(ice, periodicBonds(ice))
    for (const water of waters) {
      const model = buildPackedModel(ice, waters, { context: true, focus: water.anchor })
      const guide = model.bonds.filter((bond) => bond.guide)
      expect(guide).toHaveLength(4)
      for (const { from, to } of guide) {
        expect(model.atoms.some((atom) => atom.element === 'H' && length(subtract(atom.position, from)) < 1e-7)).toBe(true)
        expect(model.atoms.some((atom) => atom.element === 'O' && length(subtract(atom.position, to)) < 1e-7)).toBe(true)
        expect(length(subtract(from, to))).toBeLessThan(1.9)
      }
    }
    for (const id of ['helium-crystal', 'argon-crystal']) {
      const crystal = crystals.find((item) => item.id === id)!
      expect(atomicNeighbors(crystal, 0)).toHaveLength(12)
      expect(periodicBonds(crystal)).toHaveLength(0)
      expect(buildCrystalModel(crystal, [], true, 0).bonds.every(({ guide }) => guide)).toBe(true)
    }
  })

  it('highlights an actual quartz screw across cells and measures graphite on its visible layer', () => {
    const quartz = crystals[0]
    const quartzBonds = periodicBonds(quartz)
    const chain = quartzHelix(quartz, quartzBonds)
    expect(chain.length).toBeGreaterThan(4)
    const centers = chain.map(({ index, offset }) => add(quartz.basis[index].position, offset))
    for (let i = 1; i < centers.length; i += 1) expect(centers[i][2] - centers[i - 1][2]).toBeCloseTo(1 / 3, 9)
    expect(toCartesian(quartz.cell, subtract(centers[3], centers[0]))[1]).toBeCloseTo(quartz.cell.c)
    const model = buildCrystalModel(quartz, quartzBonds, true, -1, true)
    expect(model.tetrahedra).toHaveLength(centers.length)
    for (let i = 1; i < centers.length; i += 1) {
      expect(model.tetrahedra![i].filter((point) => model.tetrahedra![i - 1].some((previous) =>
        length(subtract(point, previous)) < 1e-7))).toHaveLength(1)
    }

    const graphite = crystals.find(({ id }) => id === 'graphite')!
    const [angle] = crystalAngles(graphite, periodicBonds(graphite))
    const graphiteModel = buildGraphiteLayers(graphite, false)
    expect(angle.degrees).toBeCloseTo(120)
    expect(angle.points.every((point) => graphiteModel.atoms.some((atom) => !atom.ghost &&
      length(subtract(point, atom.position)) < 1e-7))).toBe(true)
  })

  it('derives bond angles, VSEPR and bond counts for the teaching examples', () => {
    const water = molecules.find(({ id }) => id === 'water')!
    const ethylene = molecules.find(({ id }) => id === 'ethylene')!
    const toluene = molecules.find(({ id }) => id === 'toluene')!
    const waterSite = firstMolecularSite(water)
    expect(describeSite(water, waterSite).vsepr).toBe('AX₂E₂')
    expect(molecularAngles(water, waterSite)[0].degrees).toBeCloseTo(104.48, 2)
    expect(describeSite(ethylene, firstMolecularSite(ethylene)).hybrid).toBe('sp²')
    expect(molecularBondCounts(ethylene.bonds)).toEqual({ sigma: 5, pi: 1, delocalized: false })
    const carbonHybridizations = toluene.atoms.flatMap(({ element }, i) =>
      element === 'C' ? [describeSite(toluene, i).hybrid] : [])
    expect(carbonHybridizations.filter((hybrid) => hybrid === 'sp²')).toHaveLength(6)
    expect(carbonHybridizations.filter((hybrid) => hybrid === 'sp³')).toHaveLength(1)
  })

  it('finds the two catalogue stereocenters while keeping equivalent substituents unmarked', () => {
    const expected: Record<string, number[]> = { 'l-lactic-acid': [3], 'l-alanine': [3] }
    for (const molecule of molecules) {
      expect([...chiralCarbonIndices(molecule)], molecule.id).toEqual(expected[molecule.id] ?? [])
    }
  })

  it('keeps the chiral outline independent of atom selection', () => {
    const lacticAcid = molecules.find(({ id }) => id === 'l-lactic-acid')!
    const chiral = chiralCarbonIndices(lacticAcid)
    const [center] = chiral
    expect(buildMoleculeModel(lacticAcid, center).atoms.filter((atom) => atom.chiral)).toHaveLength(0)
    expect(buildMoleculeModel(lacticAcid, center, chiral).atoms[center]).toMatchObject({ chiral: true, selected: true })
    expect(buildMoleculeModel(lacticAcid, -1, chiral).atoms[center]).toMatchObject({ chiral: true, selected: false })
  })
})
