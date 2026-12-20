import { drawStudy } from './pen.js'
import materials from './materials.js'
import environment from './environment.js'
import physics from './physics.js'
import computing from './computing.js'
import earth from './earth.js'
import energy from './energy.js'
import chemistry from './chemistry.js'
import life from './life.js'
import medicine from './medicine.js'
import social from './social.js'

export const disciplines = [
  {
    id: 'materials',
    en: 'Materials Science',
    zh: '材料科学',
    legacy: [
      'transport-section',
      'pipeline-3stage',
      'thermal-storage-wheel',
      'graphical-abstract',
      'apparatus-section',
      'microstructure',
      'image-data',
    ],
    studies: materials,
  },
  {
    id: 'environment',
    en: 'Environmental Science',
    zh: '环境科学',
    legacy: ['ablation-compare'],
    studies: environment,
  },
  { id: 'physics', en: 'Physics & Optics', zh: '物理与光学', legacy: ['closed-loop'], studies: physics },
  {
    id: 'computing',
    en: 'Computer Science',
    zh: '计算机科学',
    legacy: ['terrain-architecture'],
    studies: computing,
  },
  { id: 'earth', en: 'Earth Science', zh: '地球科学', legacy: [], studies: earth },
  { id: 'energy', en: 'Energy & Engineering', zh: '能源工程', legacy: ['strategy-atlas'], studies: energy },
  { id: 'chemistry', en: 'Chemistry', zh: '化学', legacy: ['diffraction-workflow'], studies: chemistry },
  { id: 'life', en: 'Life Sciences', zh: '生命科学', legacy: [], studies: life },
  { id: 'medicine', en: 'Medicine', zh: '医学', legacy: [], studies: medicine },
  { id: 'social', en: 'Social Sciences', zh: '社会科学', legacy: [], studies: social },
]

export const atlas = new Map(disciplines.flatMap((d) => d.studies.map((s) => [s.id, s])))
export default function generate({ board }) {
  const spec = atlas.get(board.sampleTemplateId)
  return drawStudy(spec.variants?.[board.variant] ?? spec, board.sampleEdition, board.files[0])
}
