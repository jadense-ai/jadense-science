// Longitudinal cut through a cylindrical imbibition cell. Coordinates use the specimen radius as the unit.
export default function ({ THREE: T, scene, params, anchors }) {
  const tau = 2 * Math.PI,
    span = 1.5 * Math.PI
  const metal = new T.MeshStandardMaterial({
    color: 0xa2b7c6,
    metalness: 0.48,
    roughness: 0.3,
    side: T.DoubleSide,
  })
  const dark = new T.MeshStandardMaterial({
    color: 0x395365,
    metalness: 0.32,
    roughness: 0.42,
    side: T.DoubleSide,
  })
  const liquid = new T.MeshStandardMaterial({
    color: params.liquid || 0x377fab,
    roughness: 0.28,
    side: T.DoubleSide,
  })
  // Use two broad strip reflections to separate the shell from the cut face.
  const strip = new T.DirectionalLight(0xe2f5ff, 1.45)
  strip.position.set(-3, 2, 4)
  const rim = new T.DirectionalLight(0xfff4df, 1.65)
  rim.position.set(3, 3, -4)
  scene.add(strip, rim)
  const ceramic = new T.MeshStandardMaterial({ color: 0xe0d3b9, roughness: 0.85, side: T.DoubleSide })
  function add(geometry, mat, x, y, z) {
    const mesh = new T.Mesh(geometry, mat)
    mesh.position.set(x, y, z)
    scene.add(mesh)
    return mesh
  }
  function sleeve(inner, outer, y, h, material, angle = span) {
    const path = new T.Shape()
    path.absarc(0, 0, outer, 0, angle, false)
    if (inner) path.absarc(0, 0, inner, angle, 0, true)
    else path.lineTo(0, 0)
    path.closePath()
    const geo = new T.ExtrudeGeometry(path, { depth: h, bevelEnabled: false, curveSegments: 72 })
    geo.rotateX(-Math.PI / 2)
    // Ambient occlusion along the inner wall, cut edges and base. Bake into vertex
    // colours so the exported GLB keeps the same contact shading.
    const positions = geo.getAttribute('position'),
      normals = geo.getAttribute('normal')
    const tint = []
    for (let i = 0; i < positions.count; i++) {
      const px = positions.getX(i),
        pz = positions.getZ(i),
        v = positions.getY(i) / h
      const radius = Math.hypot(px, pz)
      const side = Math.abs(normals.getY(i)) < 0.5
      const cut = side && Math.abs(px * normals.getX(i) + pz * normals.getZ(i)) < 0.001
      const value = cut
        ? 0.58 + 0.22 * v + 0.18 * (radius / outer)
        : !side
          ? 0.92
          : radius < outer - 0.001
            ? 0.44 + 0.44 * v
            : 0.64 + 0.28 * v
      tint.push(value, value, value)
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    const surface = material.clone()
    surface.vertexColors = true
    return add(geo, surface, 0, y, 0)
  }
  const front = params.front ?? 0.08
  sleeve(0, 1.29, -1.53, 0.11, dark, tau)
  sleeve(1.16, 1.26, -1.42, 0.54, metal)
  sleeve(0, 1.16, -1.42, 0.35, liquid)
  sleeve(0.86, 0.96, -1.07, 2.33, metal)
  sleeve(0.86, 0.987, 1.244, 0.032, metal)
  sleeve(0.96, 0.985, -0.81, 0.025, dark)
  sleeve(1.158, 1.278, -0.896, 0.035, metal)
  sleeve(0, 0.86, -1.07, 1.07 + front, liquid)
  sleeve(0, 0.86, front, 1.26 - front, ceramic)
  const interfaceBand = new T.MeshStandardMaterial({ color: 0x69afc9, roughness: 0.26, side: T.DoubleSide })
  sleeve(0, 0.861, front - 0.013, 0.014, interfaceBand)
  for (const y of [-0.96, 1.08]) {
    sleeve(0.96, 1.12, y, 0.125, dark)
    sleeve(0.96, 1.14, y + 0.025, 0.05, metal)
  }
  for (let i = 0; i < 7; i++) {
    const angle = 0.16 + ((0.75 * tau - 0.32) * i) / 6
    const x = 1.045 * Math.cos(angle),
      z = -1.045 * Math.sin(angle)
    add(new T.CylinderGeometry(0.026, 0.026, 2.17, 16), metal, x, 0.1, z)
    add(new T.CylinderGeometry(0.066, 0.066, 0.08, 6), metal, x, 1.244, z)
    add(new T.CylinderGeometry(0.029, 0.029, 0.008, 6), dark, x, 1.287, z)
  }
  let seed = 4321
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function pores(count, mat, place) {
    const mesh = new T.InstancedMesh(new T.SphereGeometry(1, 8, 5), mat, count)
    const obj = new T.Object3D()
    for (let i = 0; i < count; i++) {
      place(obj)
      obj.scale.multiplyScalar(0.01 + rand() * 0.026)
      obj.updateMatrix()
      mesh.setMatrixAt(i, obj.matrix)
    }
    scene.add(mesh)
  }
  pores(470, new T.MeshStandardMaterial({ color: 0x998769 }), (obj) => {
    const a = rand() * span,
      r = Math.sqrt(rand()) * 0.84
    obj.position.set(Math.cos(a) * r, 1.26, -Math.sin(a) * r)
    obj.scale.set(1, 0.07, 0.8)
  })
  for (const side of [0, 1])
    for (const wet of [0, 1]) {
      pores(250, new T.MeshStandardMaterial({ color: wet ? 0x17547e : 0xad9c81 }), (obj) => {
        const r = rand() * 0.84,
          y = wet ? front - (front + 1.06) * rand() : front + (1.26 - front) * rand()
        obj.position.set(side ? r : 0, y, side ? 0 : r)
        obj.scale.set(side ? 1 : 0.07, 0.8, side ? 0.07 : 1)
      })
    }
  anchors.front = [0, front, 0.58]
  anchors.wall = [0.92, 0.84, 0]
  anchors.sample = [-0.3, 1.27, 0.33]
  anchors.reservoir = [0.1, -1.06, 1.02]
}
