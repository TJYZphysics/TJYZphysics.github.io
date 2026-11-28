import { add, interpolate, periodicBonds } from './geometry'
import type { Crystal, Point3 } from './types'

import { atoms, cubic, fcc, hcpSites, hexagonal, prototype, shifted } from './crystalLattices'
import { addedCrystals } from './addedCrystals'

// Kihara (298 K), as tabulated by Sutter et al., Tables 2–4. Translate the
// cell cut away from the atoms so all nine representatives can be seen.
const u = .4697
const [x, y, z] = [.4133, .2672, .1188]
const quartzShift: Point3 = [.151, .091, .164]
const quartz: Crystal = {
  id: 'quartz', kind: 'crystal', name: '二氧化硅', formula: 'SiO2',
  aliases: ['石英', '硅石', 'alpha quartz', 'α石英', 'silicon dioxide'],
  family: '共价晶体', phase: 'α-石英', system: '三方晶系', spaceGroup: 'P3₂21',
  cell: hexagonal(4.9137, 5.4047),
  basis: [
    ...atoms('Si', shifted([[u, 0, 0], [0, u, 2 / 3], [-u, -u, 1 / 3]], quartzShift)),
    ...atoms('O', shifted([
      [x, y, z], [-y, x - y, z + 2 / 3], [y - x, -x, z + 1 / 3],
      [x - y, -y, -z], [-x, y - x, -z + 1 / 3], [y, x, -z + 2 / 3],
    ], quartzShift)),
  ],
  coordination: 'SiO₄ 四面体',
  localHybridization: 'Si · sp³（局部近似）',
  contacts: { kind: 'covalent', from: 'Si', to: 'O', cutoff: 1.8 },
  source: {
    label: 'IUCr · α-石英（298 K）',
    url: 'https://journals.iucr.org/j/issues/2022/04/00/te5094/index.html',
    description: '分数坐标与晶格参数来自文中的表 2–4。晶胞边界做了等价平移，跨界键按周期坐标追踪。',
  },
  note: '每个 Si 与 4 个 O 相连，每个 O 桥接 2 个 Si。相邻 SiO₄ 四面体共用角点，沿 c 轴呈螺旋链，链之间相连成三维骨架。',
}

const diamondPositions: Point3[] = [...fcc, ...shifted(fcc, [.25, .25, .25])]
const tetrahedralSites = [...shifted(fcc, [.25, .25, .25]), ...shifted(fcc, [.75, .75, .75])]
const diamondStructure = prototype('A_cF8_227_a-001')
const rockSalt = prototype('AB_cF8_225_a_b-001')
const zincBlende = prototype('AB_cF8_216_a_c-001')
const rockSaltOctahedra = (anion: string, cation: string) =>
  [...atoms(anion, fcc), ...atoms(cation, shifted(fcc, [.5, 0, 0]))]

// The idealized network inserts an O at the midpoint of each diamond-type
// Si–Si connection. Its ideal cubic cell contains 8 Si, 16 O and 32 Si–O bonds.
const silicaScaffold: Crystal = {
  ...quartz,
  cell: cubic(7.44),
  basis: atoms('Si', diamondPositions),
  contacts: { kind: 'covalent', from: 'Si', to: 'Si', cutoff: 3.3 },
}
const silicaOxygen = periodicBonds(silicaScaffold).map(({ from, to, offset }) =>
  interpolate(diamondPositions[from], add(diamondPositions[to], offset), .5))

export const silicaTeachingModel: Crystal = {
  id: 'silica-network', kind: 'crystal', name: '二氧化硅（理想立方模型）', formula: 'SiO2',
  aliases: ['二氧化硅', '硅氧四面体', '方石英型', '理想立方网络'],
  family: '共价晶体', phase: '方石英型理想网络', system: '立方晶系', spaceGroup: 'Fd3̅m（理想模型）',
  cell: silicaScaffold.cell,
  basis: [...atoms('Si', diamondPositions), ...atoms('O', shifted(silicaOxygen, [0, 0, 0]))],
  coordination: 'Si 为 4 配位，O 桥接 2 个 Si',
  localHybridization: 'Si · sp³（局部模型）',
  contacts: { kind: 'covalent', from: 'Si', to: 'O', cutoff: 1.8 },
  idealized: true,
  note: '理想立方网络用于练习均摊与周期键计数。模型中的 O–Si–O 为 109.5°，Si–O–Si 为 180°。教材第三章用低温石英展示共顶点螺旋链。',
  source: {
    label: '人教版 · 选择性必修 2 · 第三章（对照 α-石英）',
    url: 'https://r2-ndr.ykt.cbern.com.cn/edu_product/esp/assets_document/b82cefe7-d631-4bde-baf9-352ca033cba4.pkg/pdf.pdf',
    description: '沿金刚石型 Si 点阵的近邻连线，在每条线的中点插入 O。晶胞边长为示意比例。',
  },
}

const bccSites: Point3[] = [[0, 0, 0], [.5, .5, .5]]
const rutileBasis = (cation: string, anion: string, u: number) => [
  ...atoms(cation, [[0, 0, 0], [.5, .5, .5]]),
  ...atoms(anion, shifted([[u, u, 0], [-u, -u, 0], [.5 + u, .5 - u, .5], [.5 - u, .5 + u, .5]], [0, 0, 0])),
]

// The four CO₂ molecules in Pa3̅ point along symmetry-related body diagonals.
const iceCellLength = 5.624
const oxygenOffset = 1.155 / (Math.sqrt(3) * iceCellLength)
const dryIcePositions: Point3[] = fcc.flatMap(([a, b, c], i) => {
  const [dx, dy, dz] = [[1, 1, 1], [-1, 1, -1], [-1, -1, 1], [1, -1, -1]][i]
  return [-1, 1].map((sign): Point3 =>
    [a + sign * dx * oxygenOffset, b + sign * dy * oxygenOffset, c + sign * dz * oxygenOffset])
})

const wurtziteSites: Point3[] = [[1 / 3, 2 / 3, 0], [2 / 3, 1 / 3, .5]]
const rutileOxygen = .305
const [iodineY, iodineZ] = [.1548, .1175]
const iodineSites: Point3[] = [
  [0, iodineY, iodineZ], [.5, -iodineY, .5 + iodineZ],
  [.5, iodineY, .5 - iodineZ], [0, -iodineY, -iodineZ],
]

export const crystals: Crystal[] = [
  quartz,
  {
    id: 'sodium-chloride', kind: 'crystal', name: '氯化钠', formula: 'NaCl', aliases: ['食盐', '岩盐', 'halite'],
    family: '离子晶体', phase: '岩盐结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(5.640), basis: rockSaltOctahedra('Cl', 'Na'),
    coordination: 'Na⁺ / Cl⁻ 均为 6 配位',
    contacts: { kind: 'coordination', from: 'Na', to: 'Cl', cutoff: 2.95 },
    source: rockSalt,
  },
  {
    id: 'cesium-chloride', kind: 'crystal', name: '氯化铯', formula: 'CsCl',
    family: '离子晶体', phase: 'CsCl 型结构', system: '立方晶系', spaceGroup: 'Pm3̅m',
    cell: cubic(4.123), basis: [...atoms('Cl', [[0, 0, 0]]), ...atoms('Cs', [[.5, .5, .5]])],
    coordination: 'Cs⁺ / Cl⁻ 均为 8 配位',
    note: '简单立方晶格上，每个重复单元含两种离子。体心 Cs⁺ 和角点 Cl⁻ 属不同粒子。',
    contacts: { kind: 'coordination', from: 'Cs', to: 'Cl', cutoff: 3.7 },
    source: prototype('AB_cP2_221_a_b-002'),
  },
  {
    id: 'calcium-fluoride', kind: 'crystal', name: '氟化钙', formula: 'CaF2', aliases: ['萤石', 'fluorite'],
    family: '离子晶体', phase: '萤石结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(5.463),
    basis: [...atoms('Ca', fcc), ...atoms('F', tetrahedralSites)],
    coordination: 'Ca²⁺ 为 8 配位，F⁻ 为 4 配位',
    contacts: { kind: 'coordination', from: 'Ca', to: 'F', cutoff: 2.5 },
    source: prototype('AB2_cF12_225_a_c-001'),
  },
  {
    id: 'magnesium-oxide', kind: 'crystal', name: '氧化镁', formula: 'MgO', aliases: ['方镁石', 'periclase'],
    family: '离子晶体', phase: '岩盐结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(4.212), basis: rockSaltOctahedra('O', 'Mg'),
    coordination: 'Mg²⁺ / O²⁻ 均为 6 配位',
    note: '按岩盐型离子近邻理解其排布。Mg–O 作用兼有离子与共价成分。',
    contacts: { kind: 'coordination', from: 'Mg', to: 'O', cutoff: 2.23 },
    source: rockSalt,
  },
  {
    id: 'diamond', kind: 'crystal', name: '金刚石', formula: 'C', aliases: ['钻石'],
    family: '共价晶体', phase: '立方金刚石', system: '立方晶系', spaceGroup: 'Fd3̅m',
    cell: cubic(3.567), basis: atoms('C', diamondPositions),
    coordination: 'C 为 4 配位，局部正四面体',
    localHybridization: 'C · sp³',
    contacts: { kind: 'covalent', from: 'C', to: 'C', cutoff: 1.7 },
    source: diamondStructure,
  },
  {
    id: 'graphite', kind: 'crystal', name: '石墨', formula: 'C',
    family: '混合型晶体', phase: '六方石墨 · AB 堆积', system: '六方晶系', spaceGroup: 'P6₃/mmc',
    cell: hexagonal(2.461, 6.708),
    basis: atoms('C', [[0, 0, .25], [0, 0, .75], [1 / 3, 2 / 3, .25], [2 / 3, 1 / 3, .75]]),
    coordination: '层内 C 为 3 配位',
    localHybridization: 'C · sp²',
    presentation: 'layers',
    contacts: { kind: 'covalent', from: 'C', to: 'C', cutoff: 1.52, order: 1.5 },
    note: '每层是共边的六元环，靠共价键连接，π 电子在同层离域。层间按 AB 错位堆积，靠范德华力维系，层间距约 3.35 Å。',
    source: prototype('A_hP4_194_bc-001'),
  },
  {
    id: 'silicon', kind: 'crystal', name: '晶体硅', formula: 'Si', aliases: ['硅', '单晶硅'],
    family: '共价晶体', phase: '金刚石型结构', system: '立方晶系', spaceGroup: 'Fd3̅m',
    cell: cubic(5.431), basis: atoms('Si', diamondPositions),
    coordination: 'Si 为 4 配位，局部正四面体',
    localHybridization: 'Si · sp³（局部近似）',
    contacts: { kind: 'covalent', from: 'Si', to: 'Si', cutoff: 2.55 },
    source: diamondStructure,
  },
  {
    id: 'dry-ice', kind: 'crystal', name: '干冰', formula: 'CO2', aliases: ['固态二氧化碳', '二氧化碳'],
    family: '分子晶体', phase: '固态二氧化碳 · I 相', system: '立方晶系', spaceGroup: 'Pa3̅',
    cell: cubic(iceCellLength),
    basis: [...atoms('C', fcc), ...atoms('O', shifted(dryIcePositions, [0, 0, 0]))],
    packing: { particle: '分子', defaultCenters: true, nearest: 12, species: { 3: { label: 'CO₂', shape: '直线形', vsepr: 'AX₂' } } },
    coordination: '每个 CO₂ 有 12 个等距分子近邻',
    localHybridization: '分子内 C · sp',
    contacts: { kind: 'covalent', from: 'C', to: 'O', cutoff: 1.25, order: 2 },
    note: 'CO₂ 的中心位于角点和面心，轴线有四种体对角线取向。分子内有两个 C=O 双键，分子间主要靠范德华力结合。',
    source: {
      label: 'Simon & Peters · 单晶衍射（150 K）',
      url: 'https://doi.org/10.1107/S0567740880009879',
      description: '以测得的立方晶胞和近似 C–O 键长重建固态 CO₂ 的周期排布。',
    },
  },
  {
    id: 'copper', kind: 'crystal', name: '铜', formula: 'Cu',
    family: '金属晶体', nearest: 12, phase: '面心立方 · FCC', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(3.615), basis: atoms('Cu', fcc),
    coordination: '每个 Cu 有 12 个最近邻',
    source: prototype('A_cF4_225_a-001'),
  },
  {
    id: 'iron', kind: 'crystal', name: 'α-铁', formula: 'Fe', aliases: ['铁', '铁素体'],
    family: '金属晶体', nearest: 8, phase: '体心立方 · BCC', system: '立方晶系', spaceGroup: 'Im3̅m',
    cell: cubic(2.866), basis: atoms('Fe', bccSites),
    coordination: '每个 Fe 有 8 个最近邻',
    note: '常温 α-铁为体心立方。高温 γ-铁采用面心立方排布。',
    source: prototype('A_cI2_229_a-001'),
  },
  {
    id: 'magnesium', kind: 'crystal', name: '镁', formula: 'Mg',
    family: '金属晶体', nearest: 12, phase: '六方最密堆积 · HCP', system: '六方晶系', spaceGroup: 'P6₃/mmc',
    cell: hexagonal(3.209, 5.211), basis: atoms('Mg', hcpSites),
    coordination: '配位数为 12（六方最密堆积）',
    presentation: 'hcp',
    note: '六方棱柱包含上下层的 12 个顶点、2 个面心和中间层的 3 个原子。ABAB 堆积的六方棱柱均摊为 6 个原子，平行六面体原胞含 2 个原子。',
    source: prototype('A_hP2_194_c-001'),
  },
  {
    id: 'zinc-blende', kind: 'crystal', name: '硫化锌（闪锌矿）', formula: 'ZnS', aliases: ['立方硫化锌'],
    family: '离子晶体', phase: '闪锌矿型 · 立方', system: '立方晶系', spaceGroup: 'F4̅3m',
    cell: cubic(5.409), basis: [...atoms('S', fcc), ...atoms('Zn', shifted(fcc, [.25, .25, .25]))],
    coordination: 'Zn / S 均为 4 配位',
    contacts: { kind: 'coordination', from: 'Zn', to: 'S', cutoff: 2.55 },
    note: 'Zn 占据 S 面心立方子晶格半数的四面体空隙。Zn–S 同时有离子和共价成分。',
    source: zincBlende,
  },
  {
    id: 'wurtzite', kind: 'crystal', name: '硫化锌（纤锌矿）', formula: 'ZnS', aliases: ['六方硫化锌'],
    family: '离子晶体', phase: '纤锌矿型 · 六方', system: '六方晶系', spaceGroup: 'P6₃mc',
    cell: hexagonal(3.8227, 6.2607),
    basis: [...atoms('Zn', wurtziteSites), ...atoms('S', shifted(wurtziteSites, [0, 0, .3748]))],
    coordination: 'Zn / S 均为 4 配位',
    contacts: { kind: 'coordination', from: 'Zn', to: 'S', cutoff: 2.55 },
    note: 'S 子晶格为六方密堆积，每个 Zn 周围仍有四个 S。',
    source: prototype('AB_hP4_186_b_b-001'),
  },
  {
    id: 'silicon-carbide', kind: 'crystal', name: '碳化硅', formula: 'SiC', aliases: ['金刚砂', '3C-SiC'],
    family: '共价晶体', phase: '3C-SiC · 闪锌矿型', system: '立方晶系', spaceGroup: 'F4̅3m',
    cell: cubic(4.360), basis: [...atoms('C', fcc), ...atoms('Si', shifted(fcc, [.25, .25, .25]))],
    coordination: 'Si / C 均为四面体配位',
    localHybridization: 'Si / C · sp³（局部近似）',
    contacts: { kind: 'covalent', from: 'Si', to: 'C', cutoff: 2.06 },
    source: zincBlende,
  },
  {
    id: 'potassium-chloride', kind: 'crystal', name: '氯化钾', formula: 'KCl',
    family: '离子晶体', phase: '岩盐结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(6.291), basis: rockSaltOctahedra('Cl', 'K'),
    coordination: 'K⁺ / Cl⁻ 均为 6 配位',
    contacts: { kind: 'coordination', from: 'K', to: 'Cl', cutoff: 3.3 },
    source: rockSalt,
  },
  {
    id: 'sodium-oxide', kind: 'crystal', name: '氧化钠', formula: 'Na2O',
    family: '离子晶体', phase: '反萤石结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(5.550), basis: [...atoms('O', fcc), ...atoms('Na', tetrahedralSites)],
    coordination: 'Na⁺ 为 4 配位，O²⁻ 为 8 配位',
    note: '偏离子性的过渡晶体，高中通常按离子晶体处理。对照萤石可看出阴、阳离子的占位互换。',
    contacts: { kind: 'coordination', from: 'Na', to: 'O', cutoff: 2.52 },
    source: {
      label: 'Na₂O 粉末 X 射线衍射',
      url: 'https://www.sciencedirect.com/science/article/pii/S0925838820301560',
      description: '常压相采用反萤石结构。O 占面心立方位置，Na 占全部四面体空隙。',
    },
  },
  {
    id: 'rutile', kind: 'crystal', name: '二氧化钛', formula: 'TiO2', aliases: ['金红石'],
    family: '离子晶体', phase: '金红石', system: '四方晶系', spaceGroup: 'P4₂/mnm',
    cell: { a: 4.594, b: 4.594, c: 2.959, gamma: 90 },
    basis: rutileBasis('Ti', 'O', rutileOxygen),
    coordination: 'TiO₆ 八面体，O 为 3 配位',
    contacts: { kind: 'coordination', from: 'Ti', to: 'O', cutoff: 2.09 },
    note: '略有畸变的 TiO₆ 八面体沿 c 轴共边连接。Ti–O 同时有离子和共价成分。',
    source: prototype('A2B_tP6_136_f_a-001'),
  },
  {
    id: 'iodine-crystal', kind: 'crystal', name: '晶体碘', formula: 'I2', aliases: ['碘', '固态碘'],
    family: '分子晶体', phase: '正交碘', system: '正交晶系', spaceGroup: 'Cmce',
    cell: { a: 7.119, b: 4.660, c: 9.796, gamma: 90 },
    basis: atoms('I', [...shifted(iodineSites, [0, 0, 0]), ...shifted(iodineSites, [.5, .5, 0])]),
    packing: { particle: '分子', species: { 2: { label: 'I₂', shape: '直线形' } } },
    coordination: '分子内 I–I 单键',
    contacts: { kind: 'covalent', from: 'I', to: 'I', cutoff: 2.96 },
    source: prototype('A_oC8_64_f-003'),
    note: '每胞均摊 4 个 I₂ 分子，即 8 个 I 原子。分子轴有两种取向。升华主要克服分子间作用力。',
  },
  {
    id: 'aluminum', kind: 'crystal', name: '铝', formula: 'Al', aliases: ['铝晶体'],
    family: '金属晶体', nearest: 12, phase: '面心立方 · FCC', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(4.049), basis: atoms('Al', fcc),
    coordination: '每个 Al 有 12 个最近邻',
    source: prototype('A_cF4_225_a-001'),
  },
  silicaTeachingModel,
  {
    id: 'lithium-fluoride', kind: 'crystal', name: '氟化锂', formula: 'LiF',
    family: '离子晶体', phase: '岩盐结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(4.027), basis: rockSaltOctahedra('F', 'Li'),
    coordination: 'Li⁺ / F⁻ 均为 6 配位',
    contacts: { kind: 'coordination', from: 'Li', to: 'F', cutoff: 2.12 },
    source: rockSalt,
  },
  {
    id: 'sodium-fluoride', kind: 'crystal', name: '氟化钠', formula: 'NaF',
    family: '离子晶体', phase: '岩盐结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(4.635), basis: rockSaltOctahedra('F', 'Na'),
    coordination: 'Na⁺ / F⁻ 均为 6 配位',
    contacts: { kind: 'coordination', from: 'Na', to: 'F', cutoff: 2.44 },
    source: rockSalt,
  },
  {
    id: 'potassium-bromide', kind: 'crystal', name: '溴化钾', formula: 'KBr',
    family: '离子晶体', phase: '岩盐结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(6.598), basis: rockSaltOctahedra('Br', 'K'),
    coordination: 'K⁺ / Br⁻ 均为 6 配位',
    contacts: { kind: 'coordination', from: 'K', to: 'Br', cutoff: 3.46 },
    source: rockSalt,
  },
  {
    id: 'silver-chloride', kind: 'crystal', name: '氯化银', formula: 'AgCl', aliases: ['角银矿'],
    family: '离子晶体', phase: '岩盐结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(5.549), basis: rockSaltOctahedra('Cl', 'Ag'),
    coordination: 'Ag⁺ / Cl⁻ 均为 6 配位',
    contacts: { kind: 'coordination', from: 'Ag', to: 'Cl', cutoff: 2.91 },
    source: rockSalt,
  },
  {
    id: 'calcium-oxide', kind: 'crystal', name: '氧化钙', formula: 'CaO', aliases: ['生石灰'],
    family: '离子晶体', phase: '岩盐结构', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(4.810), basis: rockSaltOctahedra('O', 'Ca'),
    coordination: 'Ca²⁺ / O²⁻ 均为 6 配位',
    contacts: { kind: 'coordination', from: 'Ca', to: 'O', cutoff: 2.53 },
    source: rockSalt,
  },
  {
    id: 'cuprite', kind: 'crystal', name: '氧化亚铜', formula: 'Cu2O', aliases: ['赤铜矿'],
    family: '离子晶体', phase: '赤铜矿结构', system: '立方晶系', spaceGroup: 'Pn3̅m',
    cell: cubic(4.2685), basis: [...atoms('Cu', fcc), ...atoms('O', [[.25, .25, .25], [.75, .75, .75]])],
    coordination: 'Cu⁺ 为 2 配位，O²⁻ 为四面体 4 配位',
    contacts: { kind: 'coordination', from: 'Cu', to: 'O', cutoff: 1.98 },
    note: '每个 Cu 位于两个 O 之间，每个 O 周围有四个 Cu，形成相互穿插的三维网络。',
    source: prototype('A2B_cP6_224_b_a-001'),
  },
  {
    id: 'zinc-oxide', kind: 'crystal', name: '氧化锌', formula: 'ZnO', aliases: ['锌白'],
    family: '离子晶体', phase: '纤锌矿型', system: '六方晶系', spaceGroup: 'P6₃mc',
    cell: hexagonal(3.250, 5.207),
    basis: [...atoms('Zn', wurtziteSites), ...atoms('O', shifted(wurtziteSites, [0, 0, .382]))],
    coordination: 'Zn / O 均为四面体 4 配位',
    contacts: { kind: 'coordination', from: 'Zn', to: 'O', cutoff: 2.12 },
    note: 'Zn–O 键具有离子与共价成分，局部 ZnO₄ 四面体按六方周期排布。',
    source: prototype('AB_hP4_186_b_b-001'),
  },
  {
    id: 'magnesium-fluoride', kind: 'crystal', name: '氟化镁', formula: 'MgF2',
    family: '离子晶体', phase: '金红石型', system: '四方晶系', spaceGroup: 'P4₂/mnm',
    cell: { a: 4.623, b: 4.623, c: 3.052, gamma: 90 }, basis: rutileBasis('Mg', 'F', .3031),
    coordination: 'Mg²⁺ 为 6 配位，F⁻ 为 3 配位',
    contacts: { kind: 'coordination', from: 'Mg', to: 'F', cutoff: 2.13 },
    source: prototype('A2B_tP6_136_f_a-001'),
  },
  {
    id: 'tin-dioxide', kind: 'crystal', name: '二氧化锡', formula: 'SnO2', aliases: ['锡石'],
    family: '离子晶体', phase: '金红石型', system: '四方晶系', spaceGroup: 'P4₂/mnm',
    cell: { a: 4.737, b: 4.737, c: 3.186, gamma: 90 }, basis: rutileBasis('Sn', 'O', .306),
    coordination: 'Sn 为 6 配位，O 为 3 配位',
    note: '锡石采用金红石型几何。Sn–O 键兼有离子与共价成分。',
    contacts: { kind: 'coordination', from: 'Sn', to: 'O', cutoff: 2.18 },
    source: prototype('A2B_tP6_136_f_a-001'),
  },
  {
    id: 'silver', kind: 'crystal', name: '银', formula: 'Ag',
    family: '金属晶体', nearest: 12, phase: '面心立方 · FCC', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(4.086), basis: atoms('Ag', fcc), coordination: '每个 Ag 有 12 个最近邻',
    source: prototype('A_cF4_225_a-001'),
  },
  {
    id: 'gold', kind: 'crystal', name: '金', formula: 'Au',
    family: '金属晶体', nearest: 12, phase: '面心立方 · FCC', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(4.078), basis: atoms('Au', fcc), coordination: '每个 Au 有 12 个最近邻',
    source: prototype('A_cF4_225_a-001'),
  },
  {
    id: 'nickel', kind: 'crystal', name: '镍', formula: 'Ni',
    family: '金属晶体', nearest: 12, phase: '面心立方 · FCC', system: '立方晶系', spaceGroup: 'Fm3̅m',
    cell: cubic(3.524), basis: atoms('Ni', fcc), coordination: '每个 Ni 有 12 个最近邻',
    source: prototype('A_cF4_225_a-001'),
  },
  {
    id: 'sodium-metal', kind: 'crystal', name: '钠', formula: 'Na', aliases: ['金属钠'],
    family: '金属晶体', nearest: 8, phase: '体心立方 · BCC', system: '立方晶系', spaceGroup: 'Im3̅m',
    cell: cubic(4.291), basis: atoms('Na', bccSites), coordination: '每个 Na 有 8 个最近邻',
    source: prototype('A_cI2_229_a-001'),
  },
  {
    id: 'tungsten', kind: 'crystal', name: '钨', formula: 'W',
    family: '金属晶体', nearest: 8, phase: '体心立方 · BCC', system: '立方晶系', spaceGroup: 'Im3̅m',
    cell: cubic(3.165), basis: atoms('W', bccSites), coordination: '每个 W 有 8 个最近邻',
    source: prototype('A_cI2_229_a-001'),
  },
  {
    id: 'zinc-metal', kind: 'crystal', name: '锌', formula: 'Zn', aliases: ['金属锌'],
    family: '金属晶体', nearest: 12, phase: '六方密堆积 · HCP', system: '六方晶系', spaceGroup: 'P6₃/mmc',
    cell: hexagonal(2.665, 4.947), basis: atoms('Zn', shifted(hcpSites, [-1 / 3, -2 / 3, -.25])), presentation: 'hcp', defaultPrimitive: true,
    coordination: '6 个层内近邻，另有 6 个稍远的层间近邻',
    note: 'Zn 的 c/a 约为 1.856，六方晶胞沿层间方向伸长。可观察层内与层间距离的差异。',
    source: prototype('A_hP2_194_c-001'),
  },
  {
    id: 'titanium-metal', kind: 'crystal', name: 'α-钛', formula: 'Ti', aliases: ['钛', '金属钛'],
    family: '金属晶体', nearest: 12, phase: '六方最密堆积 · HCP', system: '六方晶系', spaceGroup: 'P6₃/mmc',
    cell: hexagonal(2.951, 4.684), basis: atoms('Ti', hcpSites), presentation: 'hcp',
    coordination: '每个 Ti 有 12 个近邻',
    source: prototype('A_hP2_194_c-001'),
  },
  ...addedCrystals,
]
