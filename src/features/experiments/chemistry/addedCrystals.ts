import { add, fromCartesian, interpolate, length, periodicBonds, scale, subtract, toCartesian, wrapFraction } from './geometry'
import { atoms, cubic, fcc, hcpSites, hexagonal, shifted } from './crystalLattices'
import type { Crystal, Point3 } from './types'

const phi = (1 + Math.sqrt(5)) / 2
const icosahedron: Point3[] = [-1, 1].flatMap((a) => [-1, 1].flatMap((b): Point3[] =>
  [[0, a, b * phi], [a, b * phi, 0], [b * phi, 0, a]]))
// The directed edges of an icosahedron give the 60 vertices at truncation.
const carbonCage = icosahedron.flatMap((first) => icosahedron.filter((last) => Math.abs(length(subtract(first, last)) - 2) < 1e-8)
  .map((last) => interpolate(first, last, 1 / 3)))
const fullereneCell = cubic(14.17)
const fullereneOffsets = carbonCage.map((point) => scale(point, 3.55 / (fullereneCell.a * length(point))))

const whitePhosphorusSites: Point3[] = [
  [.67802, .07419, .00247], [.52922, .59157, .17722], [.18938, .16263, .05123], [.55505, .77774, .37360],
  [.02641, .68802, .31490], [.87186, .24034, .01126], [.67157, .51500, .30808], [.47750, .37833, .31956],
  [.13526, .06563, .37416], [.81346, .01211, .14518], [.14244, .79376, .49419], [.22608, .75015, .31893],
]

const sulfurSites: Point3[] = [
  [.85585, -.04732, -.04860], [.70723, -.02031, .00406], [.78402, .03022, .07618], [.78595, -.09239, .12947],
]
// Rettig & Trotter's Fddd setting. The other 24 operations are F translations.
function sulfurSymmetry([x, y, z]: Point3): Point3[] {
  return [[x, y, z], [.75 + x, -y, .75 + z], [.75 - x, y, .75 - z], [-x, .75 + y, .75 + z],
    [x, .75 - y, .75 - z], [.75 + x, .75 + y, -z], [.75 - x, .75 - y, z], [-x, -y, -z]]
}

const tetrahedral: Point3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
const octahedral: Point3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
const ligandsAt = (cell: Crystal['cell'], site: Point3, directions: Point3[], distance: number) =>
  directions.map((direction) => wrapFraction(add(site, fromCartesian(cell, scale(direction, distance / length(direction))))))

const ammoniumCell = cubic(3.8742)
const ammoniumCenter: Point3 = [.5, .5, .5]
const phosphorusChlorideCell = { a: 9.22, b: 9.22, c: 7.44, gamma: 90 }
const phosphorusCations: Point3[] = [[.25, .75, 0], [.75, .25, 0]]
const phosphorusAnions: Point3[] = [[.25, .25, .62], [.75, .75, .38]]

// Keep the ideal coordination polyhedra staggered. These azimuths give a
// minimum inter-ion Cl···Cl distance of about 3.44 Å (Table III: 3.43 Å).
function orientLigands(points: Point3[], degrees: number): Point3[] {
  const angle = degrees * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return points.map(([x, y, z]) => [x * cos - y * sin, z, -x * sin - y * cos])
}
const phosphorusTetrahedron = orientLigands(tetrahedral, 25)
const phosphorusOctahedron = orientLigands(octahedral, 22)

const iceCell = hexagonal(4.50, 7.33)
const iceZ = .0625
const iceOxygen: Point3[] = [[1 / 3, 2 / 3, iceZ], [2 / 3, 1 / 3, .5 + iceZ],
  [2 / 3, 1 / 3, 1 - iceZ], [1 / 3, 2 / 3, .5 - iceZ]]

function iceHydrogens() {
  const edges = periodicBonds({
    cell: iceCell, basis: atoms('O', iceOxygen), contacts: { kind: 'coordination', from: 'O', to: 'O', cutoff: 3 },
  })
  const donors = iceOxygen.map((): Point3[] => [])
  // An Euler tour orients each O···O edge once, giving two donors per oxygen.
  let index = 0
  while (edges.length) {
    const next = edges.findIndex(({ from, to }) => from === index || to === index)
    if (next < 0) {
      index = edges[0].from
      continue
    }
    const [{ from, to, offset }] = edges.splice(next, 1)
    const forward = from === index
    const neighbor = forward ? to : from
    donors[index].push(add(iceOxygen[neighbor], forward ? offset : scale(offset, -1)))
    index = neighbor
  }
  // Place the H pair symmetrically about the two donor directions.
  const unit = (v: Point3) => scale(v, 1 / length(v))
  const halfAngle = 106.6 * Math.PI / 360
  return donors.flatMap(([first, last], i) => {
    const center = iceOxygen[i]
    const a = unit(toCartesian(iceCell, subtract(first, center)))
    const b = unit(toCartesian(iceCell, subtract(last, center)))
    const middle = scale(unit(add(a, b)), Math.cos(halfAngle))
    const side = scale(unit(subtract(a, b)), Math.sin(halfAngle))
    return [add(middle, side), subtract(middle, side)].map((direction) =>
      wrapFraction(add(center, fromCartesian(iceCell, scale(direction, 1.004)))))
  })
}

export const addedCrystals: Crystal[] = [
  {
    id: 'fullerene-crystal', name: '富勒烯', formula: 'C60', kind: 'crystal', aliases: ['碳60', '足球烯', '巴基球', 'fullerite', 'buckminsterfullerene'],
    family: '分子晶体', phase: 'C₆₀ · 室温面心立方', system: '立方晶系', spaceGroup: 'Fm3̅m（平均）',
    cell: fullereneCell, basis: atoms('C', fcc.flatMap((center) => shifted(fullereneOffsets, center))),
    contacts: { kind: 'covalent', from: 'C', to: 'C', cutoff: 1.62 },
    packing: { particle: '分子', defaultCenters: true, nearest: 12, species: { 60: { label: 'C₆₀', shape: '截角二十面体 · 12 个五边形与 20 个六边形' } } },
    coordination: '每个 C₆₀ 有 12 个等距分子近邻', localHybridization: 'C · 近似 sp²，曲面上有 π 电子离域',
    note: '单个分子的 60 个碳各连 3 个碳，共 90 条 C–C 连接。分子中心按面心立方排布，分子间以范德华力维系。室温的分子取向无序。球棍采用固定取向与等边碳笼示意。',
    source: { label: 'Heiney 等 · 固态 C₆₀', url: 'https://www.sciencedirect.com/science/article/pii/0022369792902312', description: '晶胞采用室温面心立方的分子中心和代表性晶格常数。碳笼使用等边的截角二十面体近似。' },
  },
  {
    id: 'white-phosphorus', name: '白磷', formula: 'P4', kind: 'crystal', aliases: ['黄磷', 'β-白磷', 'white phosphorus'],
    family: '分子晶体', phase: 'β-白磷 · 162 K', system: '三斜晶系', spaceGroup: 'P1̅',
    cell: { a: 11.02330, b: 5.50000, c: 10.88274, alpha: 100.53939, beta: 94.68776, gamma: 99.81036 },
    basis: atoms('P', [...whitePhosphorusSites, ...whitePhosphorusSites.map((point) => wrapFraction(scale(point, -1)))]),
    contacts: { kind: 'covalent', from: 'P', to: 'P', cutoff: 2.35 },
    packing: { particle: '分子', species: { 4: { label: 'P₄', shape: '四个 P 位于四面体的顶点' } } },
    coordination: '每个 P 在分子内与 3 个 P 相连',
    note: 'P₄ 由四个顶点和六条 P–P 键构成，分子内 P–P–P 约 60°。晶胞展示有序低温 β 相，分子之间靠范德华力结合。',
    source: { label: 'AFLOW · Simon 等的 β-白磷坐标', url: 'https://aflow.org/p/A_aP24_2_12i-001/', description: '采用 162 K 的 P₄ 晶体数据，由 12 个独立 P 位点与反演生成 24 个 P 位点。' },
  },
  {
    id: 'orthorhombic-sulfur', name: '斜方硫', formula: 'S8', kind: 'crystal', aliases: ['α-S8', 'α硫', '硫磺', 'orthorhombic sulfur'],
    family: '分子晶体', phase: 'α-S₈ · 298 K', system: '正交晶系', spaceGroup: 'Fddd',
    cell: { a: 10.4646, b: 12.866, c: 24.486, gamma: 90 },
    basis: atoms('S', fcc.flatMap((tile) => shifted(sulfurSites.flatMap(sulfurSymmetry), tile))),
    contacts: { kind: 'covalent', from: 'S', to: 'S', cutoff: 2.19 },
    packing: { particle: '分子', species: { 8: { label: 'S₈', shape: '冠状八元环', vsepr: '单个 S · AX₂E₂' } } },
    coordination: '每个 S 在环内与 2 个 S 相连',
    note: '8 个硫原子交替起伏，闭合成冠状 S₈ 环。每个分子有 8 条 S–S 单键，分子之间靠范德华力结合。',
    source: { label: 'IUCr · Rettig 与 Trotter', url: 'https://journals.iucr.org/paper?cnor=a27614', description: '采用 298 K 的斜方硫精修，按 Fddd 的对称操作展开。' },
  },
  {
    id: 'ammonium-chloride', name: '氯化铵', formula: 'NH4Cl', kind: 'crystal',
    family: '离子晶体', phase: '室温 · CsCl 型离子排布', system: '立方晶系', spaceGroup: 'Pm3̅m（平均）',
    cell: ammoniumCell, basis: [...atoms('N', [ammoniumCenter]), ...atoms('Cl', [[0, 0, 0]]),
      ...atoms('H', ligandsAt(ammoniumCell, ammoniumCenter, tetrahedral, 1.03))],
    contacts: { kind: 'covalent', from: 'N', to: 'H', cutoff: 1.15 },
    packing: { particle: '离子', nearest: 8, species: {
      5: { label: 'NH₄⁺', shape: '正四面体', vsepr: 'AX₄ · N 为 sp³', color: '#5a86e1' },
      1: { label: 'Cl⁻', shape: '单原子离子', color: '#58a65c' },
    } },
    coordination: '每个 NH₄⁺ 周围有 8 个 Cl⁻，反之亦然',
    note: 'NH₄⁺ 在体心，Cl⁻ 在顶角。四条 N–H 键在形成铵根后等价，异号离子靠静电作用结合。',
    source: { label: 'Kurki-Suonio 等 · 中子衍射', url: 'https://www.mv.helsinki.fi/home/kurkisuo/6.1.A/76-ActaA-NH4Cl-Neutron.pdf', description: '取 295 K 的离子中心和晶胞参数。图中的铵根画出室温取向无序中的一种四面体取向。' },
  },
  {
    id: 'phosphorus-pentachloride', name: '五氯化磷', formula: 'PCl5', kind: 'crystal', aliases: ['固态五氯化磷', 'PCl4', 'PCl6'],
    family: '离子晶体', phase: '固态 · [PCl₄]⁺ 与 [PCl₆]⁻', system: '四方晶系', spaceGroup: 'P4/n（实验相）',
    cell: phosphorusChlorideCell, idealized: true,
    basis: [...atoms('P', [...phosphorusCations, ...phosphorusAnions]), ...atoms('Cl', [
      ...phosphorusCations.flatMap((site, i) => ligandsAt(phosphorusChlorideCell, site, phosphorusTetrahedron.map((point) => scale(point, i ? -1 : 1)), 1.98)),
      ...phosphorusAnions.flatMap((site) => ligandsAt(phosphorusChlorideCell, site, phosphorusOctahedron, 2.06)),
    ])],
    contacts: { kind: 'covalent', from: 'P', to: 'Cl', cutoff: 2.22 },
    packing: { particle: '离子', nearest: 8, species: {
      5: { label: '[PCl₄]⁺', shape: '正四面体（理想）', vsepr: 'AX₄', color: '#dca150' },
      7: { label: '[PCl₆]⁻', shape: '正八面体（理想）', vsepr: 'AX₆', color: '#54acad' },
    } },
    coordination: '阳离子内 P 四配位，阴离子内 P 六配位',
    note: '固态由等量的 [PCl₄]⁺ 和 [PCl₆]⁻ 构成，化学式为 PCl₅。气态的独立 PCl₅ 分子为三角双锥。',
    source: { label: 'Clark、Powell 与 Wells · 晶体衍射', url: 'https://doi.org/10.1039/JR9420000642', description: '晶胞尺寸、离子数和近似键长取自衍射。教学模型采用近似的离子位置及理想多面体，并参考实测的离子间 Cl···Cl 距离设置取向。' },
  },
  {
    id: 'helium-crystal', name: '氦', formula: 'He', kind: 'crystal', aliases: ['固氦', '氦-4', 'helium'],
    family: '分子晶体', phase: '固态 ⁴He · 高压低温 HCP', system: '六方晶系', spaceGroup: 'P6₃/mmc',
    cell: hexagonal(3.6, 3.6 * Math.sqrt(8 / 3)), basis: atoms('He', hcpSites), nearest: 12, idealized: true,
    presentation: 'hcp',
    coordination: '单原子堆积，六方密排近邻共 12 个',
    note: '氦在常压下仅靠降温无法凝固。这里取高压低温下的一种六方固相。稀有气体晶体由原子构成，高中按粒子间作用力归入分子晶体。',
    source: { label: 'Physical Review Letters · 固态 ⁴He', url: 'https://doi.org/10.1103/PhysRevLett.98.085301', description: '参考约 40 bar、0.07–0.4 K 下观测到的 HCP 相。晶格长度仅为示意，采用理想密排的轴比。' },
  },
  {
    id: 'argon-crystal', name: '氩', formula: 'Ar', kind: 'crystal', aliases: ['固氩', 'argon'],
    family: '分子晶体', phase: '固态 Ar · 4.2 K', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(5.3118), basis: atoms('Ar', fcc), nearest: 12,
    coordination: '每个 Ar 有 12 个等距原子近邻',
    note: '固态氩由单个 Ar 原子面心立方堆积，原子间以色散力结合。按高中分类归入分子晶体。',
    source: { label: 'Barrett 与 Meyer · 固态氩 X 射线衍射', url: 'https://doi.org/10.1063/1.1726009', description: '采用 4.2 K 测得的面心立方晶胞参数。' },
  },
  {
    id: 'ice-ih', name: '普通冰', formula: 'H2O', kind: 'crystal', aliases: ['冰 Ih', '六方冰', '固态水', 'ice'],
    family: '分子晶体', phase: '冰 Ih · 六方冰', system: '六方晶系', spaceGroup: 'P6₃/mmc（平均）',
    cell: iceCell, basis: [...atoms('O', iceOxygen), ...atoms('H', iceHydrogens())],
    contacts: { kind: 'covalent', from: 'O', to: 'H', cutoff: 1.15 },
    packing: { particle: '分子', nearest: 4, hydrogenBonds: true, species: { 3: { label: 'H₂O', shape: 'V 形', vsepr: 'AX₂E₂' } } },
    coordination: '每个水分子通过氢键连接 4 个近邻，呈四面体排布', localHybridization: 'O · sp³（高中近似）',
    note: '点选一个水分子可观察它相邻的四条氢键。分子内 O–H 为共价键，分子间方向性氢键形成疏松骨架。',
    source: { label: 'IUCr · 六方冰 Ih', url: 'https://journals.iucr.org/m/issues/2024/05/00/vq5006/', description: '采用近似的六方氧骨架和符合冰规则的质子排布示意。每个 O 两个共价 H，每一对氢键近邻之间有一个 H。' },
  },
]
