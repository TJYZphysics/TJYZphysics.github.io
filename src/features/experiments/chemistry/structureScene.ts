import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { ThemeMode } from '../../../lib/theme'
import { elementAppearance, type ModelAtom, type ModelBond, type RenderModel } from './renderModel'
import type { AngleReadout } from './structureAnalysis'
import type { Point3 } from './types'

const yAxis = new THREE.Vector3(0, 1, 0)
const xAxis = new THREE.Vector3(1, 0, 0)
const asVector = (point: Point3) => new THREE.Vector3(...point)

const colors = {
  dark: { edge: '#9cb4c2', bond: '#8d9eaa', ghost: '#819baa', focus: '#ffd98e', angle: '#7dc9ff' },
  light: { edge: '#527079', bond: '#809097', ghost: '#7a9b9c', focus: '#ad6914', angle: '#1766b7' },
}

export const chiralCarbonColors = { dark: '#d9adfa', light: '#793fa4' }

interface Cylinder {
  from: THREE.Vector3
  to: THREE.Vector3
  radius: number
}

function bondCylinders(bond: ModelBond): Cylinder[] {
  const from = asVector(bond.from)
  const to = asVector(bond.to)
  const direction = to.clone().sub(from).normalize()
  const axis = Math.abs(direction.dot(yAxis)) > .92 ? xAxis : yAxis
  const side = direction.clone().cross(axis).normalize()
  const radius = bond.coordination ? .026 : bond.selected ? .079 : bond.ghost ? .047 : .065

  const rod = (offset: number, start = 0, end = 1, thickness = radius): Cylinder => {
    const delta = side.clone().multiplyScalar(offset)
    return {
      from: from.clone().lerp(to, start).add(delta),
      to: from.clone().lerp(to, end).add(delta),
      radius: thickness,
    }
  }
  if (bond.coordination) return [0, 1, 2, 3, 4].map((i) => rod(0, i / 5, (i + .6) / 5))
  if (bond.ghost && !bond.selected) return [rod(0)]
  if (bond.order === 1.5) {
    return [rod(-.046), ...[0, 1, 2, 3].map((i) => rod(.107, i / 4, (i + .55) / 4, radius * .48))]
  }
  if (bond.order === 2) return [rod(-.092), rod(.092)]
  if (bond.order === 3) return [rod(-.13, 0, 1, radius * .78), rod(0, 0, 1, radius * .78), rod(.13, 0, 1, radius * .78)]
  return [rod(0)]
}

export interface StructureScene {
  setModel(model: RenderModel, context: boolean, labelsVisible: boolean, theme: ThemeMode, angle: AngleReadout | null): void
  setAutoRotate(enabled: boolean): void
  reset(): void
  lookDown(): void
  zoom(factor: number): void
  dispose(): void
}

export function createStructureScene(
  host: HTMLDivElement,
  onAtom: (index: number | null, offset?: Point3) => void,
  onContextLost: () => void,
): StructureScene {
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', '三维结构。用方向键旋转，加减键缩放，Home 复位，Esc 取消选中。')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setClearColor(0, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  host.append(canvas)

  const labelLayer = document.createElement('div')
  labelLayer.className = 'chem-label-layer'
  labelLayer.setAttribute('aria-hidden', 'true')
  host.append(labelLayer)

  const scene = new THREE.Scene()
  const group = new THREE.Group()
  scene.add(group)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 250)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = false
  controls.enablePan = true
  controls.minZoom = .58
  controls.maxZoom = 4
  controls.rotateSpeed = .82
  controls.autoRotateSpeed = .62

  const fill = new THREE.HemisphereLight('#e6f1ff', '#536377', 2.25)
  const key = new THREE.DirectionalLight('#ffffff', 2.05)
  key.position.set(-4, 7, 8)
  const rim = new THREE.DirectionalLight('#bbdef9', .8)
  rim.position.set(4, 2, -6)
  scene.add(fill, key, rim)

  const sphere = new THREE.SphereGeometry(1, 28, 20)
  const ghostSphere = new THREE.SphereGeometry(1, 12, 8)
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 12)
  const temporary: (THREE.Material | THREE.BufferGeometry | THREE.InstancedMesh)[] = []
  const labels: { element: HTMLSpanElement; point: THREE.Vector3 }[] = []
  const solidAtoms: { mesh: THREE.InstancedMesh; atoms: ModelAtom[] }[] = []
  const object = new THREE.Object3D()
  const raycaster = new THREE.Raycaster()
  const projected = new THREE.Vector3()
  let width = 1
  let height = 1
  let radius = 2
  let isContext = false
  let isCrystal = false
  let view: RenderModel['view']
  let frame = 0
  let lastFrame = 0
  let disposed = false

  function requestDraw() {
    if (frame || disposed) return
    frame = requestAnimationFrame(draw)
  }

  function draw(now: number) {
    frame = 0
    if (controls.autoRotate) {
      controls.update(lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 0)
      requestDraw()
    }
    lastFrame = now
    renderer.render(scene, camera)
    for (const { element, point } of labels) {
      projected.copy(point).project(camera)
      const visible = Math.abs(projected.x) <= .96 && Math.abs(projected.y) <= .96 && Math.abs(projected.z) <= 1
      element.hidden = !visible
      if (visible) {
        const x = (projected.x + 1) * width / 2
        const y = (1 - projected.y) * height / 2
        element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
      }
    }
  }

  function frameCamera() {
    const aspect = width / height
    const span = radius * (isContext ? 1.37 : isCrystal || view ? 1.02 : 1.21)
    const x = span * Math.max(1, aspect)
    const y = span * Math.max(1, 1 / aspect)
    camera.left = -x
    camera.right = x
    camera.top = y
    camera.bottom = -y
    camera.updateProjectionMatrix()
    requestDraw()
  }

  function placeCamera(direction: THREE.Vector3) {
    controls.target.set(0, 0, 0)
    camera.position.copy(direction.setLength(radius * 5.6))
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.update()
    requestDraw()
  }

  function reset() {
    const direction = view === 'layers' ? new THREE.Vector3(.8, 4.2, 3.15)
      : view === 'packing' ? new THREE.Vector3(-1.1, 2.45, 4.2)
      : view === 'particle' ? new THREE.Vector3(.86, .85, 1.65)
      : isCrystal ? new THREE.Vector3(-1.45, 1.26, 2) : new THREE.Vector3(.32, .26, 1.7)
    placeCamera(direction)
  }

  function resize() {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    renderer.setSize(width, height, false)
    frameCamera()
  }

  function zoom(factor: number) {
    camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom)
    camera.updateProjectionMatrix()
    requestDraw()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const turn = Math.PI / 18
    switch (event.key) {
      case 'ArrowLeft': controls.rotateLeft(turn); break
      case 'ArrowRight': controls.rotateLeft(-turn); break
      case 'ArrowUp': controls.rotateUp(turn); break
      case 'ArrowDown': controls.rotateUp(-turn); break
      case '+': case '=': zoom(1.15); break
      case '-': case '_': zoom(1 / 1.15); break
      case 'Home': reset(); break
      case 'Escape': onAtom(null); break
      default: return
    }
    event.preventDefault()
  }

  let start: { id: number; x: number; y: number; dragged: boolean } | null = null
  const onDown = (event: PointerEvent) => {
    start = event.isPrimary && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false } : null
  }
  const onMove = (event: PointerEvent) => {
    if (start && start.id === event.pointerId && Math.hypot(start.x - event.clientX, start.y - event.clientY) > 6) start.dragged = true
  }
  const onUp = (event: PointerEvent) => {
    const pointer = start
    start = null
    if (!pointer || pointer.dragged || pointer.id !== event.pointerId || Math.hypot(pointer.x - event.clientX, pointer.y - event.clientY) > 6) return
    const bounds = canvas.getBoundingClientRect()
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) return
    const ndc = new THREE.Vector2(
      (event.clientX - bounds.x) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.y) / bounds.height * 2,
    )
    raycaster.setFromCamera(ndc, camera)
    const [hit] = raycaster.intersectObjects(solidAtoms.map(({ mesh }) => mesh))
    if (!hit) {
      onAtom(null)
      return
    }
    if (hit.instanceId === undefined) return
    const atom = solidAtoms.find(({ mesh }) => mesh === hit.object)?.atoms[hit.instanceId]
    if (atom?.index !== undefined) onAtom(atom.index, atom.offset)
  }
  const onCancel = () => { start = null }
  const lost = (event: Event) => {
    event.preventDefault()
    onContextLost()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(host)
  controls.addEventListener('change', requestDraw)
  canvas.addEventListener('keydown', onKeyDown)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)
  canvas.addEventListener('webglcontextlost', lost)
  resize()

  function clearModel() {
    group.clear()
    labelLayer.replaceChildren()
    labels.length = 0
    solidAtoms.length = 0
    for (const resource of temporary.splice(0)) resource.dispose()
  }

  function addLabel(text: string, point: THREE.Vector3, kind: string) {
    const element = document.createElement('span')
    element.className = `chem-model-label chem-model-label--${kind}`
    element.textContent = text
    labelLayer.append(element)
    labels.push({ element, point })
  }

  function addLines(points: THREE.Vector3[], color: string, opacity = 1, continuous = false) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = new THREE.LineBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: false })
    const line = continuous ? new THREE.Line(geometry, material) : new THREE.LineSegments(geometry, material)
    temporary.push(geometry, material)
    line.renderOrder = 2
    group.add(line)
    return line
  }

  function addInstanced(geometry: THREE.BufferGeometry, material: THREE.Material, count: number) {
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    temporary.push(mesh, material)
    group.add(mesh)
    return mesh
  }

  function addAtomOutline(position: THREE.Vector3, size: number, color: string) {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
    const outline = new THREE.Mesh(sphere, material)
    outline.position.copy(position)
    outline.scale.setScalar(size)
    temporary.push(material)
    group.add(outline)
  }

  function addAtoms(model: RenderModel, theme: ThemeMode, showLabels: boolean) {
    for (const ghost of [true, false]) {
      const atoms = model.atoms.filter((atom) => atom.ghost === ghost)
      if (!atoms.length) continue
      const material = new THREE.MeshPhongMaterial({
        color: ghost ? colors[theme].ghost : '#ffffff',
        opacity: ghost ? (theme === 'light' ? .18 : .22) : 1,
        transparent: ghost,
        depthWrite: !ghost,
        shininess: ghost ? 8 : 43,
        specular: ghost ? '#26333c' : '#5e6368',
      })
      const mesh = addInstanced(ghost ? ghostSphere : sphere, material, atoms.length)
      mesh.renderOrder = ghost ? 1 : 0
      atoms.forEach((atom, i) => {
        const style = elementAppearance[atom.element]
        const size = (atom.radius ?? style.radius) * (ghost ? .86 : 1)
        object.position.set(...atom.position)
        object.quaternion.identity()
        object.scale.setScalar(size)
        object.updateMatrix()
        mesh.setMatrixAt(i, object.matrix)
        if (!ghost) mesh.setColorAt(i, new THREE.Color(atom.color ?? style.color))
        if (atom.selected) addAtomOutline(object.position, size * 1.095, colors[theme].focus)
        if (atom.chiral) addAtomOutline(object.position, size * 1.22, chiralCarbonColors[theme])
        if (showLabels && atom.label) addLabel(atom.label, object.position.clone(), 'atom')
      })
      if (!ghost) solidAtoms.push({ mesh, atoms })
    }
  }

  function addBonds(model: RenderModel, theme: ThemeMode) {
    const palette = colors[theme]
    const styles = [
      { include: (bond: ModelBond) => bond.ghost, color: palette.ghost, opacity: .15 },
      { include: (bond: ModelBond) => !bond.ghost && !bond.selected && bond.guide, color: palette.angle, opacity: .9 },
      { include: (bond: ModelBond) => !bond.ghost && !bond.selected && bond.coordination && !bond.guide, color: palette.edge, opacity: .7 },
      { include: (bond: ModelBond) => !bond.ghost && !bond.selected && !bond.coordination, color: palette.bond, opacity: 1 },
      { include: (bond: ModelBond) => bond.selected, color: palette.focus, opacity: 1 },
    ]
    for (const { include, color, opacity } of styles) {
      const rods = model.bonds.filter(include).flatMap(bondCylinders)
      if (!rods.length) continue
      const material = new THREE.MeshPhongMaterial({
        color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, shininess: 28,
      })
      const mesh = addInstanced(cylinder, material, rods.length)
      mesh.renderOrder = opacity < 1 ? 1 : 0
      rods.forEach(({ from, to, radius: thickness }, i) => {
        const delta = to.clone().sub(from)
        object.position.copy(from).lerp(to, .5)
        object.quaternion.setFromUnitVectors(yAxis, delta.clone().normalize())
        object.scale.set(thickness, delta.length(), thickness)
        object.updateMatrix()
        mesh.setMatrixAt(i, object.matrix)
      })
    }
  }

  function addTetrahedron(points: Point3[], theme: ThemeMode) {
    const vertexes = points.map(asVector)
    const geometry = new THREE.BufferGeometry().setFromPoints(vertexes)
    geometry.setIndex([0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2])
    const color = theme === 'dark' ? '#70d8d1' : '#2c8c85'
    const material = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide,
    })
    const faces = new THREE.Mesh(geometry, material)
    faces.renderOrder = 2
    temporary.push(geometry, material)
    group.add(faces)
    const edges = vertexes.flatMap((first, i) => vertexes.slice(i + 1).flatMap((last) => [first, last]))
    addLines(edges, color, .7)
  }

  function addAngle(angle: AngleReadout, theme: ThemeMode) {
    const [first, center, last] = angle.points.map(asVector)
    const from = first.clone().sub(center)
    const to = last.clone().sub(center)
    const radius = Math.min(from.length(), to.length()) * .57
    const start = from.normalize()
    const end = to.normalize()
    const normal = end.clone().addScaledVector(start, -start.dot(end))
    if (normal.lengthSq() < 1e-8) normal.crossVectors(start, Math.abs(start.dot(yAxis)) > .93 ? xAxis : yAxis)
    normal.normalize()
    const radians = angle.degrees * Math.PI / 180
    const arcPoint = (t: number, r: number) => center.clone()
      .addScaledVector(start, r * Math.cos(radians * t))
      .addScaledVector(normal, r * Math.sin(radians * t))
    const color = colors[theme].angle
    const marks = addLines([first, center, center, last], color, .75)
    const points = Array.from({ length: 41 }, (_, i) => arcPoint(i / 40, radius))
    const arc = addLines(points, color, 1, true)
    for (const line of [arc, marks]) {
      line.material.depthTest = false
      line.material.transparent = true
      line.renderOrder = 4
    }
    addLabel(`${angle.degrees.toFixed(1)}°`, arcPoint(.5, radius * 1.34), 'angle')
  }

  return {
    setModel(model, context, labelsVisible, theme, angle) {
      clearModel()
      radius = model.radius
      isContext = context
      isCrystal = model.edges.length > 0
      view = model.view
      addAtoms(model, theme, labelsVisible)
      addBonds(model, theme)
      for (const corners of model.tetrahedra ?? []) addTetrahedron(corners, theme)
      const palette = colors[theme]
      if (model.edges.length) addLines(model.edges.flat().map(asVector), palette.edge, .8)
      for (const { label, from, to } of model.axes) {
        addLines([asVector(from), asVector(to)], palette.edge, .94)
        addLabel(label, asVector(to), 'axis')
      }
      if (angle) addAngle(angle, theme)
      frameCamera()
    },
    setAutoRotate(enabled) {
      controls.autoRotate = enabled
      lastFrame = 0
      requestDraw()
    },
    reset,
    lookDown: () => placeCamera(new THREE.Vector3(0, 1, .0001)),
    zoom,
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.dispose()
      canvas.removeEventListener('keydown', onKeyDown)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      canvas.removeEventListener('webglcontextlost', lost)
      clearModel()
      sphere.dispose()
      ghostSphere.dispose()
      cylinder.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
      labelLayer.remove()
    },
  }
}
