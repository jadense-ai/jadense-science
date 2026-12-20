// Unit square in plan, a sinuous incised valley on a tilted mountain block.
export function elevation(x, y) {
  const bank = x - 0.48 - 0.098 * Math.sin(7 * y) - 0.04 * Math.sin(12 * y + 1)
  const folds = (x, y) => Math.sin(x * 13 + y * 4 + Math.sin(y * 10)) * Math.cos(y * 14 - 6 * x)
  let rough = 0
  for (let f = 1; f <= 32; f *= 2) rough += folds(f * x, f * y) / f
  return Math.min(
    1,
    0.075 +
      0.28 * (1 - y) +
      (1 - Math.exp(-Math.abs(bank) * 5)) * (0.48 + 0.135 * rough + 0.09 * Math.cos(y * 5 + 3 * x)),
  )
}
export default function ({ THREE: T, scene }) {
  const n = 240,
    w = 5.6,
    h = 4.5
  const g = new T.PlaneGeometry(w, h, n, n)
  const colors = [],
    stops = [0x245977, 0x43a19a, 0x8eb477, 0xdac693, 0xab7960, 0xf7f6ee].map((v) => new T.Color(v))
  const height = (x, y) => elevation(x, y) * 1.94
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const z = elevation(i / n, j / n)
      g.attributes.position.setZ(j * (n + 1) + i, z * 1.94)
      const v = z * 5,
        k = Math.min(4, Math.floor(v))
      const color = stops[k].clone().lerp(stops[k + 1], v - k)
      if (Math.abs(z * 16 - Math.round(z * 16)) < 0.043) color.multiplyScalar(0.71)
      colors.push(...color.toArray())
    }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const surface = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
  surface.rotation.x = -Math.PI / 2
  scene.add(surface)
  for (let s = 0; s < 4; s++) {
    const verts = [],
      idx = [],
      cs = []
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        x = [f, 1, 1 - f, 0][s],
        y = [0, f, 1, 1 - f][s],
        v = height(x, y)
      for (const [k, z] of [v, 0.68 * v - 0.04, 0.42 * v - 0.09, -0.19].entries()) {
        verts.push(w * (x - 0.5), z, h * (y - 0.5))
        cs.push(...new T.Color([0xa78368, 0xebd6ac, 0xb19780, 0x776962][k]).toArray())
        if (i && k) {
          const a = i * 4 + k
          idx.push(a - 5, a - 1, a, a - 5, a, a - 4)
        }
      }
    }
    const wall = new T.BufferGeometry()
    wall.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    wall.setAttribute('color', new T.Float32BufferAttribute(cs, 3))
    wall.setIndex(idx)
    wall.computeVertexNormals()
    scene.add(new T.Mesh(wall, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })))
  }
  const key = new T.DirectionalLight(0xfff6ee, 2.15)
  key.position.set(-5, 3, -3)
  scene.add(key)
}
