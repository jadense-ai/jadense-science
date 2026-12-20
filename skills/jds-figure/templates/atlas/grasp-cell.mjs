// Y is up. All four views use the same gear, with its bore on the world Y axis.
export default function build({ THREE: T, scene, params, anchors }) {
  const { view = 'cell', teeth = 20, opening = 2, gearColor = '#178993' } = params
  const tau = 2 * Math.PI
  const v = (...p) => new T.Vector3(...p)
  const material = (color, metalness = 0.22, roughness = 0.37) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const steel = material('#a8b8c7', 0.43),
    silver = material('#dce5ea', 0.37)
  const graphite = material('#304156'),
    dark = material('#142032'),
    pad = material('#131c27', 0)
  const orange = material('#ef6a1b', 0.14),
    amber = material('#ffac36')
  const teal = material(gearColor, 0.36),
    rim = material('#81cfcc', 0.4)
  const group = (parent, x, y, z) => {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }
  function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geometry, mat)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  const box = (g, m, x, y, z, w, h, d) => mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z)
  const cyl = (g, m, x, y, z, r, h, n = 48) => mesh(g, new T.CylinderGeometry(r, r, h, n), m, x, y, z)
  const rod = (g, m, a, b, r, end = r) => {
    const delta = v(...b).sub(v(...a))
    const mid = v(...a).addScaledVector(delta, 0.5)
    const part = mesh(g, new T.CylinderGeometry(end, r, delta.length(), 36), m, ...mid.toArray())
    part.quaternion.setFromUnitVectors(v(0, 1, 0), delta.normalize())
    return part
  }
  const cable = (g, m, pts, r) =>
    mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => v(...p))), 48, r, 10), m)
  function shadow(x, y, z, w, d) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, '#0f243a88')
    grad.addColorStop(0.65, '#0f243a45')
    grad.addColorStop(1, '#0f243a00')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
    const mat = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    })
    mesh(scene, new T.PlaneGeometry(w, d), mat, x, y, z).rotation.x = -Math.PI / 2
  }

  // Machined spur gear with through holes, chamfers and a stepped hub.
  function extrude(profile, m, y, height, bevel) {
    const geometry = new T.ExtrudeGeometry(profile, {
      depth: height - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 32,
    })
    const part = mesh(scene, geometry, m, 0, y + bevel, 0)
    part.rotation.x = -Math.PI / 2
  }
  const ring = (m, outer, inner, y, h, bevel) => {
    const profile = new T.Shape().absarc(0, 0, outer, 0, tau)
    profile.holes.push(new T.Path().absarc(0, 0, inner, 0, tau, true))
    extrude(profile, m, y, h, bevel)
  }
  const gear = new T.Shape()
  for (let i = 0; i < teeth; i++) {
    for (const [t, r] of [
      [-0.5, 0.835],
      [-0.3, 0.835],
      [-0.17, 0.984],
      [0.17, 0.984],
      [0.3, 0.835],
    ]) {
      const a = ((i + t) * tau) / teeth
      const x = Math.cos(a) * r,
        y = Math.sin(a) * r
      if (!i && t === -0.5) gear.moveTo(x, y)
      else gear.lineTo(x, y)
    }
  }
  gear.closePath()
  gear.holes.push(new T.Path().absarc(0, 0, 0.22, 0, tau, true))
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * tau) / 6
    gear.holes.push(new T.Path().absarc(0.552 * Math.cos(a), 0.552 * Math.sin(a), 0.146, 0, tau, true))
  }
  extrude(gear, teal, 0.01, 0.26, 0.017)
  ring(rim, 0.785, 0.749, 0.27, 0.014, 0.004)
  ring(teal, 0.372, 0.22, 0.27, 0.069, 0.01)
  ring(steel, 0.315, 0.215, 0.339, 0.036, 0.007)
  ring(silver, 0.285, 0.238, 0.375, 0.012, 0.003)
  const light = new T.DirectionalLight(0xe0f1ff, 2.25)
  light.position.set(-4, 4, -3)
  scene.add(light)
  if (view !== 'depth') shadow(0, 0.006, 0.035, 2.35, 2.2)

  const { eye = [1.4, 2.4, -1.1], focus = [0, 0.16, 0] } = params
  if (view !== 'grip') {
    // Drilled fixture plate. Its top face is the common reference plane y = 0.
    box(scene, steel, -0.42, -0.11, 0, 5.9, 0.2, 3.42)
    box(scene, silver, -0.42, -0.012, 0, 5.88, 0.024, 3.4)
    box(scene, graphite, -0.42, -0.224, 0, 5.82, 0.036, 3.34)
    for (let i = -8; i <= 6; i++)
      for (let j = -4; j <= 4; j++) {
        const x = i * 0.38,
          z = j * 0.38
        if (x * x + z * z < 1.09) continue
        cyl(scene, steel, x, 0.001, z, 0.042, 0.003, 16)
        cyl(scene, graphite, x, 0.003, z, 0.027, 0.004, 16)
      }
  }
  if (view === 'rgb' || view === 'depth') {
    scene.background = new T.Color(view === 'depth' ? '#261f59' : '#deebf1')
    if (view === 'depth') {
      // Encode camera-space distance per fragment, including the visible plate inside each bore.
      const depth = new T.ShaderMaterial({
        vertexShader: `varying float distanceZ;
          void main() {
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            distanceZ = -p.z;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `varying float distanceZ;
          void main() {
            float z = clamp((distanceZ - 2.05) / 1.7, 0., 1.) * 3.;
            vec3 a = vec3(.99, .87, .49), b = vec3(.23, .77, .70);
            vec3 c = vec3(.18, .42, .71), d = vec3(.15, .12, .35);
            gl_FragColor = vec4(mix(mix(a, b, min(z, 1.)), mix(c, d, max(z - 2., 0.)), clamp(z - 1., 0., 1.)), 1.);
          }`,
      })
      scene.traverse((obj) => {
        if (obj.isMesh) obj.material = depth
      })
    }
    return
  }

  // Parallel jaw gripper. The inner faces of the pads are at ±opening/2.
  function gripper(x, y, z, angle) {
    const g = group(scene, x, y, z)
    g.rotation.y = angle
    box(g, graphite, 0, 1.03, 0, 2.58, 0.45, 0.59)
    box(g, steel, 0, 1.27, 0, 2.54, 0.04, 0.55)
    box(g, dark, 0, 0.826, 0, 2.59, 0.09, 0.6)
    box(g, silver, 0, 1.064, 0.305, 1.58, 0.244, 0.025)
    box(g, amber, 0, 1.064, 0.32, 0.92, 0.059, 0.01)
    for (const s of [-1, 1]) {
      for (const h of [0.918, 1.163]) rod(g, silver, [s * 1.14, h, 0.29], [s * 1.14, h, 0.309], 0.045)
      box(g, steel, s * 0.61, 0.755, 0, 1.17, 0.07, 0.32)
      const finger = group(g, (s * opening) / 2, 0, 0)
      box(finger, graphite, 0, 0.68, 0, 0.42, 0.15, 0.44)
      box(finger, silver, s * 0.115, 0.34, 0, 0.152, 0.59, 0.348)
      box(finger, pad, s * 0.022, 0.166, 0, 0.044, 0.24, 0.33)
      box(finger, orange, s * 0.117, 0.466, 0, 0.16, 0.07, 0.36)
      for (const h of [0.153, 0.54]) rod(finger, dark, [s * 0.115, h, 0.17], [s * 0.115, h, 0.18], 0.034)
      anchors[s < 0 ? 'left' : 'right'] = group(finger, 0, 0.152, 0.16)
    }
    cyl(g, orange, 0, 1.344, 0, 0.32, 0.11)
    cyl(g, dark, 0, 1.43, 0, 0.302, 0.07)
    cyl(g, steel, 0, 1.525, 0, 0.269, 0.12)
    for (let i = 0; i < 8; i++)
      cyl(
        g,
        graphite,
        0.207 * Math.cos((i * tau) / 8),
        1.59,
        0.207 * Math.sin((i * tau) / 8),
        0.025,
        0.021,
        6,
      )
    anchors.gripper = group(g, 1.2, 1.1, 0.25)
  }
  if (view === 'grip') {
    gripper(0, 0, 0, 0)
    anchors.hub = [0.27, 0.39, 0.06]
    return
  }

  // Park the arm beside the camera's field of view during acquisition.
  shadow(-2.25, 0.005, -0.26, 1.96, 1.6)
  const shoulder = [-2.2, 0.72, -0.28],
    elbow = [-2.68, 2.31, -0.28],
    wrist = [-1.16, 2.53, -0.28]
  for (const [y, r, h, m] of [
    [0.072, 0.575, 0.14, graphite],
    [0.185, 0.465, 0.09, steel],
    [0.342, 0.43, 0.23, orange],
    [0.49, 0.395, 0.065, dark],
    [0.535, 0.32, 0.04, silver],
  ])
    cyl(scene, m, shoulder[0], y, shoulder[2], r, h)
  for (let i = 0; i < 10; i++)
    cyl(
      scene,
      steel,
      -2.2 + 0.514 * Math.cos((i * tau) / 10),
      0.157,
      -0.28 + 0.514 * Math.sin((i * tau) / 10),
      0.032,
      0.032,
      6,
    )
  function joint([x, y, z], r) {
    const part = group(scene, x, y, z)
    part.rotation.x = Math.PI / 2
    for (const [p, radius, h, m] of [
      [0, 1, 1.7, orange],
      [0.86, 0.81, 0.08, dark],
      [0.94, 0.7, 0.12, graphite],
      [1.02, 0.53, 0.07, steel],
      [1.06, 0.36, 0.05, graphite],
    ])
      cyl(part, m, 0, p * r, 0, radius * r, r * h)
    for (let i = 0; i < 6; i++)
      cyl(
        part,
        silver,
        0.62 * r * Math.cos((i * tau) / 6),
        r * 1.01,
        0.62 * r * Math.sin((i * tau) / 6),
        0.04 * r,
        0.02,
        6,
      )
  }
  rod(scene, orange, shoulder, elbow, 0.31, 0.228)
  rod(scene, orange, elbow, wrist, 0.234, 0.161)
  rod(scene, graphite, [-2.34, 2.36, -0.28], [-2.25, 2.37, -0.28], 0.24)
  rod(scene, silver, [-1.53, 2.475, -0.28], [-1.38, 2.495, -0.28], 0.185)
  joint(shoulder, 0.407)
  joint(elbow, 0.333)
  joint(wrist, 0.237)
  cable(
    scene,
    pad,
    [
      [-2.43, 0.55, -0.37],
      [-2.98, 1.54, -0.37],
      [-2.99, 2.58, -0.37],
      [-2.44, 2.77, -0.37],
      [-1.7, 2.73, -0.37],
      [-1.34, 2.62, -0.37],
    ],
    0.045,
  )
  rod(scene, orange, wrist, [-1.16, 2.096, -0.28], 0.147)
  gripper(-1.16, 0.506, -0.28, -1.48)
  anchors.arm = elbow
  anchors.gear = [0.11, 0.24, 0.77]

  // An independent sensor mast keeps the view fixed while the arm moves.
  const post = [2.15, 0, -1.1]
  shadow(2.15, 0.006, -1.1, 0.84, 0.73)
  box(scene, graphite, 2.15, 0.072, -1.1, 0.53, 0.14, 0.55)
  rod(scene, steel, post, [2.15, 2.63, -1.1], 0.092)
  for (const y of [0.2, 2.47]) cyl(scene, graphite, 2.15, y, -1.1, 0.14, 0.159)
  rod(scene, graphite, [2.15, 2.47, -1.1], eye, 0.072)
  const sensor = group(scene, ...eye)
  sensor.lookAt(...focus)
  box(sensor, graphite, 0, 0, -0.14, 0.86, 0.34, 0.32)
  box(sensor, silver, 0, 0, 0.024, 0.88, 0.31, 0.046)
  for (const x of [-0.276, 0, 0.276]) {
    rod(sensor, dark, [x, 0, 0.045], [x, 0, 0.093], 0.115)
    rod(sensor, material('#275378'), [x, 0, 0.093], [x, 0, 0.104], 0.077)
  }
  anchors.sensor = sensor
  const beam = new T.MeshBasicMaterial({
    color: '#1799ba',
    transparent: true,
    opacity: 0.085,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const edge = new T.MeshBasicMaterial({ color: '#428da9', transparent: true, opacity: 0.6 })
  for (let i = 0; i < 4; i++) {
    const corner = (k) => [
      0.96 * Math.cos((k * tau) / 4 + 0.25),
      0.084,
      0.96 * Math.sin((k * tau) / 4 + 0.25),
    ]
    const a = corner(i),
      b = corner(i + 1)
    mesh(scene, new T.BufferGeometry().setFromPoints([v(...eye), v(...a), v(...b)]), beam)
    rod(scene, edge, eye, a, 0.007)
  }
}
