import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '../dist/playwright/index.mjs'
import { root, local, asset, hash } from './storage.js'

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { browserError, candidates } from './browsers.js'
export { executable } from './browsers.js'

// One fresh profile per launch. Never attach to a running browser or use its profile.
export async function isolated(run, software = false, options = {}) {
  const failed = []
  for (const entry of candidates(options)) {
    const profile = await mkdtemp(join(tmpdir(), 'jds-figure-profile-'))
    let context, timer
    try {
      try {
        context = await chromium.launchPersistentContext(profile, {
          executablePath: entry.path,
          headless: true,
          timeout: 15000,
          chromiumSandbox: process.platform !== 'linux' || process.getuid() !== 0,
          serviceWorkers: 'block',
          acceptDownloads: false,
          offline: true,
          args: [
            '--enable-automation',
            '--disable-sync',
            '--disable-extensions',
            '--disable-background-networking',
            ...(software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
          ],
        })
      } catch (error) {
        failed.push(entry.name + ' (' + error.message.split('\n')[0].slice(0, 180) + ')')
        continue
      }
      await context.route('**/*', (route) => route.abort())
      const page = context.pages()[0] || (await context.newPage())
      await page.setContent(
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; font-src data:; style-src \'unsafe-inline\'; script-src blob:; connect-src blob: data:">',
      )
      return await Promise.race([
        run(page, entry),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('Render timeout')), 45000)
        }),
      ])
    } finally {
      clearTimeout(timer)
      try {
        await context?.close()
      } finally {
        await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
      }
    }
  }
  throw browserError(failed)
}
export const dataUrl = (dir, path) => {
  const type = path.split('.').pop().replace('jpg', 'jpeg').replace('svg', 'svg+xml')
  return 'data:image/' + type + ';base64,' + readFileSync(local(dir, path)).toString('base64')
}

async function drawScene({ library, code, model, textures, layer, width, height, glb }) {
  const load = (src) => import(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))
  const { THREE, GLTFLoader, GLTFExporter } = await load(library)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(layer.fov || 34, width / height, 0.01, 5000)
  const target = new THREE.Vector3(...(layer.target || [0, 0, 0]))
  const r = layer.distance || 6,
    a = ((layer.azimuth ?? 30) * Math.PI) / 180,
    e = ((layer.elevation ?? 22) * Math.PI) / 180
  camera.position.set(r * Math.sin(a) * Math.cos(e), r * Math.sin(e), r * Math.cos(a) * Math.cos(e)).add(target)
  camera.lookAt(target)
  const light = new THREE.DirectionalLight(0xffffff, layer.intensity ?? 2.4)
  light.position.set(4, 7, 5)
  scene.add(light, new THREE.HemisphereLight(0xffffff, 0xc2ced3, 1.9))
  if (model)
    scene.add(
      (await new GLTFLoader().parseAsync(Uint8Array.from(atob(model), (v) => v.charCodeAt(0)).buffer, '')).scene,
    )
  const anchors = {}
  if (code)
    await (await load(code)).default({ THREE, scene, camera, anchors, textures, params: layer.params || {} })
  scene.updateMatrixWorld(true)
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
  const points = {}
  for (const [name, pos] of Object.entries(anchors)) {
    const p = (
      Array.isArray(pos)
        ? new THREE.Vector3(...pos)
        : pos.getWorldPosition
          ? pos.getWorldPosition(new THREE.Vector3())
          : pos
    ).project(camera)
    points[name] = [(1 + p.x) / 2, (1 - p.y) / 2]
  }
  if (glb) {
    const buffer = await new GLTFExporter().parseAsync(scene, { binary: true })
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result.split(',')[1])
      reader.readAsDataURL(new Blob([buffer]))
    })
  }
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(width, height)
  renderer.render(scene, camera)
  return { points, png: renderer.domElement.toDataURL().split(',')[1] }
}

export async function sceneResult(dir, layer, glb = false) {
  const width = Math.round(layer.renderWidth || Math.max(1024, layer.width * 3))
  const height = Math.round((width * layer.height) / layer.width)
  if (width * height > 32000000 || width <= 0 || height <= 0) throw Error('Invalid scene resolution')
  const input = {
    library: readFileSync(join(root, 'dist/three.js'), 'utf8'),
    width,
    height,
    layer,
    glb,
    code: layer.module && readFileSync(local(dir, layer.module), 'utf8'),
    model: layer.model && readFileSync(local(dir, layer.model)).toString('base64'),
    textures: Object.fromEntries(Object.entries(layer.textures || {}).map(([k, v]) => [k, dataUrl(dir, v)])),
  }
  const run = (p) => p.evaluate(drawScene, input)
  if (process.env.JDS_NO_WEBGL && !glb) throw Error('WebGL disabled')
  let result
  try {
    result = await isolated(run)
  } catch (e) {
    if (!/WebGL|GL context/i.test(e.message)) throw e
    result = await isolated(run, true)
  }
  if (glb) return Buffer.from(result, 'base64')
  return {
    points: result.points,
    assetId: asset(dir, Buffer.from(result.png, 'base64'), 'scene.png', {
      type: 'render',
      module: layer.module,
      model: layer.model,
    }),
    naturalWidth: width,
    naturalHeight: height,
  }
}

export async function renderScenes(dir, board, force = false) {
  const b = structuredClone(board)
  const warnings = []
  for (const l of b.layers.filter((l) => l.kind === 'scene')) {
    const { assetId, points, signature, naturalWidth, naturalHeight, ...params } = l
    const key = hash(JSON.stringify(params))
    if (!force && assetId && existsSync(local(dir, assetId)) && key === signature) continue
    try {
      Object.assign(l, await sceneResult(dir, l), { signature: key })
    } catch (e) {
      if (!assetId || !existsSync(local(dir, assetId))) throw e
      warnings.push({ code: 'last-render', layer: l.id, message: e.message })
    }
  }
  return { board: b, warnings }
}
