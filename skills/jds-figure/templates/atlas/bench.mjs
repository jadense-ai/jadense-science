// Two equal-focal-length lenses. Object, Fourier stop and image are separated by 2f.
export default function ({ THREE: T, scene, anchors }) {
  const material = (color, metalness = 0, roughness = 0.43) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide })
  const steel = material(0x99afc0, 0.58),
    navy = material(0x22384c, 0.42),
    gold = material(0xc99041, 0.4),
    base = material(0xd9e2e6, 0.2)
  function add(g, m, x, y, z = 0) {
    const o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    scene.add(o)
    return o
  }
  const box = (x, y, z, a, b, c, m) => add(new T.BoxGeometry(a, b, c), m, x, y, z)
  const cylinder = (x, y, z, r, h, m) => add(new T.CylinderGeometry(r, r, h, 48), m, x, y, z)
  function ring(x, y, r, t, m) {
    const o = add(new T.TorusGeometry(r, t, 12, 96), m, x, y)
    o.rotation.y = Math.PI / 2
  }
  box(0, -0.16, 0, 9.15, 0.3, 2.7, steel)
  box(0, -0.01, 0, 9.15, 0.045, 2.7, base)
  for (let i = -14; i <= 14; i++)
    for (let j = -4; j <= 4; j++) cylinder(i * 0.31, 0.014, j * 0.29, 0.042, 0.012, navy)
  for (const z of [-0.38, 0.38]) {
    box(0, 0.092, z, 8.85, 0.15, 0.21, navy)
    box(0, 0.17, z, 8.8, 0.025, 0.13, steel)
  }
  const axis = 1.54
  for (const x of [-4, -2, 0, 2, 4]) {
    box(x, 0.23, 0, 0.59, 0.15, 1.15, navy)
    cylinder(x, 0.58, 0, 0.16, 0.61, steel)
    cylinder(x, 0.83, 0, 0.113, 0.58, navy)
    cylinder(x, 0.79, 0, 0.18, 0.09, gold)
    for (const z of [-0.48, 0.48]) cylinder(x, 0.325, z, 0.07, 0.048, steel)
    if (Math.abs(x) === 2) {
      const glass = material(0x69bace, 0.18, 0.12)
      glass.transparent = true
      glass.opacity = 0.46
      const lens = add(new T.SphereGeometry(0.655, 64, 48), glass, x, axis)
      lens.scale.x = 0.23
      ring(x, axis, 0.676, 0.079, navy)
      ring(x + 0.065, axis, 0.67, 0.021, gold)
    } else if (!x) {
      const iris = add(new T.RingGeometry(0.125, 0.52, 80), navy, x, axis)
      iris.rotation.y = Math.PI / 2
      ring(x, axis, 0.51, 0.042, gold)
      ring(x, axis, 0.138, 0.014, steel)
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6
        const blade = add(new T.RingGeometry(0.17, 0.466, 12, 1, a, 0.485), steel, x + 0.004, axis)
        blade.rotation.y = Math.PI / 2
      }
    } else {
      box(x, axis, 0, 0.13, 1.27, 1.27, navy)
      box(x + 0.07, axis, 0, 0.02, 1.09, 1.09, base)
      for (let k = -3; k <= 3; k++) box(x + 0.09, axis, k * 0.125, 0.015, 0.78, 0.058, x < 0 ? navy : gold)
    }
  }
  for (let i = 0; i < 4; i++) {
    const radii = [0.37, 0.62, 0.09, 0.62, 0.37]
    const mat = new T.MeshBasicMaterial({
      color: 0xf87835,
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
      side: T.DoubleSide,
    })
    const o = add(new T.CylinderGeometry(radii[i + 1], radii[i], 2, 72, 1, true), mat, 2 * i - 3, axis)
    o.rotation.z = -Math.PI / 2
  }
  const fill = new T.DirectionalLight(0xeefbff, 2.5)
  fill.position.set(-4, 4, -3)
  scene.add(fill)
  Object.assign(anchors, { object: [-4, 2.2, 0], filter: [0, 2.1, 0], image: [4, 2.2, 0] })
}
