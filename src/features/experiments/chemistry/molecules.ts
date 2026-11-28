import snapshots from './moleculeStructures.json'
import type { BondOrder, MolecularFamily, Molecule } from './types'

type Snapshot = {
  atoms: [string, number, number, number][]
  bonds: [number, number, BondOrder][]
  cas?: string
  cid?: number
  conformer?: string
}

const structures = snapshots as unknown as Record<keyof typeof snapshots, Snapshot>
type Entry = [id: keyof typeof structures, name: string, formula: string, note?: string, aliases?: string[]]

function makeMolecules(family: MolecularFamily, entries: Entry[]): Molecule[] {
  return entries.map(([id, name, formula, note, aliases]) => {
    const { atoms, bonds, cas, cid, conformer } = structures[id]
    return {
      id, name, formula, family, note, aliases,
      kind: 'molecule',
      atoms: atoms.map(([element, x, y, z]) => ({ element, position: [x, y, z] })),
      bonds: bonds.map(([from, to, order]) => ({ from, to, order })),
      source: cas ? {
        label: 'NIST CCCBDB · 实验几何',
        url: `https://cccbdb.nist.gov/expgeom2x.asp?casno=${cas}`,
        description: '采用 CCCBDB 实验几何条目中的笛卡尔坐标。键角由同一组坐标计算。',
      } : {
        label: `PubChem · CID ${cid}`,
        url: `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`,
        description: `采用 PubChem 的计算构象 ${conformer}。键角随所选构象变化。`,
      },
    }
  })
}

export const molecules = [
  ...makeMolecules('无机分子', [
    ['water', '水', 'H2O', '两个 O–H 键和两对孤电子对在 O 周围形成四个电子域。', ['water']],
    ['carbon-dioxide', '二氧化碳', 'CO2', '每条 C=O 双键在 VSEPR 中各占一个电子域。', ['干冰气态', 'carbon dioxide']],
    ['ammonia', '氨', 'NH3', '三个 N–H 键和一对孤电子对围绕 N，分子呈三角锥形。', ['氨气']],
    ['methane', '甲烷', 'CH4', '四个等价的 C–H 键指向正四面体的四个顶点。'],
  ]).map((m) => m.id === 'methane' ? { ...m, family: '有机分子' as const } : m),
  ...makeMolecules('有机分子', [
    ['ethylene', '乙烯', 'C2H4', 'C=C 含一条 σ 键与一条 π 键。两个碳原子的局部成键都在同一平面内。', ['ethene']],
    ['propane', '丙烷', 'C3H8', '点选三个碳原子，可以比较端基与中间碳的局部键角。'],
    ['toluene', '甲苯', 'C7H8', '苯环的碳近似 sp² 杂化，甲基碳近似 sp³ 杂化。环上的虚线表示 π 电子离域。', ['甲基苯']],
  ]),
  ...makeMolecules('单质分子', [
    ['hydrogen', '氢气', 'H2', undefined, ['氢', 'dihydrogen']],
    ['nitrogen', '氮气', 'N2', undefined, ['氮', 'dinitrogen']],
    ['oxygen', '氧气', 'O2', undefined, ['氧', 'dioxygen']],
    ['fluorine', '氟气', 'F2', undefined, ['氟', 'difluorine']],
    ['chlorine', '氯气', 'Cl2', undefined, ['氯', 'dichlorine']],
    ['ozone', '臭氧', 'O3', '两条 O–O 键等价。虚线表示 π 电子离域。'],
  ]),
  ...makeMolecules('无机分子', [
    ['hydrogen-chloride', '氯化氢', 'HCl'],
    ['hydrogen-fluoride', '氟化氢', 'HF'],
    ['carbon-monoxide', '一氧化碳', 'CO'],
    ['hydrogen-sulfide', '硫化氢', 'H2S', 'H–S–H 键角接近 90°，S 的 3p 轨道对成键贡献较大。'],
    ['sulfur-dioxide', '二氧化硫', 'SO2', 'S 周围有两个成键电子域和一对孤电子对。图中的双键采用常用的 Lewis 表示。'],
    ['nitrogen-dioxide', '二氧化氮', 'NO2', 'NO₂ 有一个未成对电子。虚线表示两条等价的 N–O 键中离域的 π 电子。'],
    ['nitrous-oxide', '一氧化二氮', 'N2O', '模型的键线采用 N≡N⁺–O⁻ 这一共振式。', ['氧化亚氮', '笑气']],
    ['phosphine', '磷化氢', 'PH3', 'H–P–H 键角接近 90°，P 的 3p 轨道对成键贡献较大。'],
    ['boron-trifluoride', '三氟化硼', 'BF3', 'B 周围的三个成键电子域位于同一平面。'],
    ['silicon-tetrachloride', '四氯化硅', 'SiCl4'],
    ['phosphorus-trichloride', '三氯化磷', 'PCl3'],
    ['sulfur-tetrafluoride', '四氟化硫', 'SF4', '在 VSEPR 模型中，孤电子对占据三角双锥的一个赤道位置。'],
    ['phosphorus-pentafluoride', '五氟化磷', 'PF5', '三角双锥有三条赤道键和两条轴向键，键长和夹角都可以从模型中区分。'],
    ['sulfur-hexafluoride', '六氟化硫', 'SF6', '六个 F 指向八面体的六个顶点，相邻的 F–S–F 键角约为 90°。'],
    ['xenon-difluoride', '二氟化氙', 'XeF2', '在 VSEPR 模型中，三对孤电子对占据赤道位置，两个 F 位于轴向。'],
    ['hydrogen-peroxide', '过氧化氢', 'H2O2', '沿 O–O 轴观察，可以看到两端的 O–H 键朝向不同平面。', ['双氧水']],
  ]),
  ...makeMolecules('有机分子', [
    ['ethane', '乙烷', 'C2H6'],
    ['acetylene', '乙炔', 'C2H2', 'C≡C 含一条 σ 键与两条 π 键，分子呈直线形。', ['ethyne']],
    ['propene', '丙烯', 'C3H6', '双键两端的碳采用 sp² 模型，甲基碳采用 sp³ 模型。'],
    ['butane', '正丁烷', 'C4H10', '转动模型可以观察四个碳原子的链状骨架。', ['丁烷', 'n-butane']],
    ['isobutane', '异丁烷', 'C4H10', '这是正丁烷的构造异构体，中心碳连着三个甲基。', ['2-甲基丙烷']],
    ['cyclohexane', '环己烷', 'C6H12', '模型展示椅式构象。沿环平面附近观察，可以区分轴向氢和赤道氢。'],
    ['benzene', '苯', 'C6H6', '六个碳构成近似正六边形，六条 C–C 键等价。环上的虚线表示 π 电子离域。'],
    ['styrene', '苯乙烯', 'C8H8', '分子包含一个苯环和一个乙烯基。', ['乙烯基苯']],
    ['methanol', '甲醇', 'CH4O', undefined, ['CH3OH']],
    ['ethanol', '乙醇', 'C2H6O', 'O 的两个成键方向构成 V 形的 C–O–H。', ['酒精', 'C2H5OH']],
    ['dimethyl-ether', '二甲醚', 'C2H6O', '与乙醇分子式相同，O 在分子中连着两个碳。', ['甲醚', 'CH3OCH3']],
    ['formaldehyde', '甲醛', 'CH2O', '羰基碳周围的原子近似共面。', ['HCHO']],
    ['acetaldehyde', '乙醛', 'C2H4O', undefined, ['CH3CHO']],
    ['acetone', '丙酮', 'C3H6O', undefined, ['二甲基酮', 'CH3COCH3']],
    ['formic-acid', '甲酸', 'CH2O2', undefined, ['蚁酸', 'HCOOH']],
    ['acetic-acid', '乙酸', 'C2H4O2', undefined, ['醋酸', 'CH3COOH']],
    ['ethyl-acetate', '乙酸乙酯', 'C4H8O2', undefined, ['CH3COOC2H5']],
    ['phenol', '苯酚', 'C6H6O', '羟基直接连接到苯环上。', ['C6H5OH']],
    ['glycerol', '甘油', 'C3H8O3', '三个碳原子各连着一个羟基。', ['丙三醇']],
    ['l-lactic-acid', 'L-乳酸', 'C3H6O3', 'α-碳连着羟基、羧基、甲基和氢原子，是乳酸的手性碳。', ['(S)-乳酸', '2-羟基丙酸', 'lactic acid']],
    ['urea', '尿素', 'CH4N2O', '两个 N 的孤电子对均可与羰基共轭。', ['CO(NH2)2']],
    ['dichloromethane', '二氯甲烷', 'CH2Cl2'],
    ['carbon-tetrachloride', '四氯化碳', 'CCl4'],
    ['glycine', '甘氨酸', 'C2H5NO2', '模型采用中性分子构象。晶体中的甘氨酸通常以两性离子存在。', ['氨基乙酸', 'NH2CH2COOH']],
    ['l-alanine', 'L-丙氨酸', 'C3H7NO2', 'α-碳连着氨基、羧基、甲基和氢原子。这里展示中性分子构象。', ['(S)-丙氨酸', '2-氨基丙酸', 'alanine']],
  ]),
]
