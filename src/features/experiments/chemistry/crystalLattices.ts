import { add, wrapFraction } from './geometry'
import type { Crystal, Point3 } from './types'

export const atoms = (element: string, positions: Point3[]) => positions.map((position) => ({ element, position }))
export const shifted = (points: Point3[], offset: Point3) => points.map((point) => wrapFraction(add(point, offset)))
export const fcc: Point3[] = [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]]
export const hcpSites: Point3[] = [[1 / 3, 2 / 3, .25], [2 / 3, 1 / 3, .75]]
export const cubic = (a: number): Crystal['cell'] => ({ a, b: a, c: a, gamma: 90 })
export const hexagonal = (a: number, c: number): Crystal['cell'] => ({ a, b: a, c, gamma: 120 })
export const prototype = (code: string): Crystal['source'] => ({
  label: 'AFLOW 晶体结构原型',
  url: `https://aflowlib.org/p/${code}/`,
  description: '分数坐标采用该结构原型，晶格常数取代表性近似值。',
})
