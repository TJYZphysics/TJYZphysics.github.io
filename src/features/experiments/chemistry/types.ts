export type Point3 = readonly [number, number, number]

export interface AtomPosition {
  element: string
  position: Point3
}

export interface StructureSource {
  label: string
  url: string
  description: string
}

interface MaterialInfo {
  id: string
  name: string
  formula: string
  aliases?: string[]
  note?: string
  source: StructureSource
}

export type MolecularFamily = '无机分子' | '有机分子' | '单质分子'
export type BondOrder = 1 | 1.5 | 2 | 3

export interface MolecularBond {
  from: number
  to: number
  order: BondOrder
}

export interface Molecule extends MaterialInfo {
  kind: 'molecule'
  family: MolecularFamily
  atoms: AtomPosition[]
  bonds: MolecularBond[]
}

export type CrystalFamily = '共价晶体' | '混合型晶体' | '离子晶体' | '分子晶体' | '金属晶体'

export interface CrystalContacts {
  kind: 'covalent' | 'coordination'
  from: string
  to: string
  cutoff: number
  order?: BondOrder
}

export interface CrystalPacking {
  particle: '分子' | '离子'
  species: Record<number, { label: string; shape?: string; vsepr?: string; color?: string }>
  defaultCenters?: boolean
  nearest?: number
  hydrogenBonds?: boolean
}

export interface Crystal extends MaterialInfo {
  kind: 'crystal'
  family: CrystalFamily
  phase: string
  system: '立方晶系' | '六方晶系' | '三方晶系' | '四方晶系' | '正交晶系' | '三斜晶系'
  spaceGroup: string
  // Lengths are in ångströms and unspecified angles default to 90°.
  cell: { a: number; b: number; c: number; alpha?: number; beta?: number; gamma: number }
  // Fractional coordinates in the half-open cell [0, 1)³.
  basis: AtomPosition[]
  coordination: string
  localHybridization?: string
  presentation?: 'layers' | 'hcp'
  defaultPrimitive?: boolean
  packing?: CrystalPacking
  nearest?: number
  idealized?: boolean
  contacts?: CrystalContacts
}

export type Material = Molecule | Crystal
