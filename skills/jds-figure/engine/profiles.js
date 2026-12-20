import { readFileSync } from 'node:fs'

// Only names from bundled indexes can reach the filesystem. A saved conference
// always uses an edition ID, even when the caller supplied a series alias.
const read = (file) => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'))
export const journals = read('journals/index.json')
export const conferences = read('conferences/index.json')

function load(folder, entry, key) {
  if (!entry || !/^[a-z0-9-]+$/.test(entry.id) || entry.file !== entry.id + '.json')
    throw Error('Unknown ' + folder.slice(0, -1) + ' ' + key)
  const profile = read(folder + '/' + entry.file)
  if (profile.id !== entry.id) throw Error('Profile ID mismatch: ' + key)
  return profile
}

export const journal = (key) => load('journals', journals.find((j) => j.id === key), key)

export function conference(key) {
  for (const entry of conferences) {
    if (entry.id === key || entry.series === key) return load('conferences', entry, key)
    const older = entry.history?.find((v) => v.id === key)
    if (older) return load('conferences', older, key)
  }
  throw Error('Unknown conference ' + key)
}

export function publication({ journal: key, conference: edition, publicationStage, figureType }) {
  if (key && edition) throw Error('Choose either a journal or a conference')
  const p = key ? journal(key) : edition ? conference(edition) : null
  if (!p) {
    if (publicationStage || figureType) throw Error('Choose a publication profile first')
    return null
  }
  if (p.stages) {
    const stage = publicationStage || p.stages[0]
    if (!p.stages.includes(stage)) throw Error('Unsupported publication stage for ' + p.id)
    Object.assign(p, p.stageOverrides?.[stage], { publicationStage: stage })
    p.rules = p.rules.filter((r) => [r.stage].flat().includes(stage))
  } else if (publicationStage) throw Error('No selectable stage for ' + p.id)
  const byType = p.resolution.byType || p.resolution.greaterThan
  if (figureType && !Object.hasOwn(byType || {}, figureType)) throw Error('Unsupported figure type for ' + p.id)
  if (figureType && p.resolution.greaterThan) p.outputDpiExclusive = true
  p.outputMinDpi = figureType ? byType[figureType] : p.resolution.outputMinDpi ?? (byType ? null : p.resolution.photographMinDpi)
  return p
}

export function publicationFields(p, figureType) {
  return {
    journal: p && !p.series ? p.id : undefined,
    conference: p?.series ? p.id : undefined,
    publicationStage: p?.publicationStage,
    figureType: p && figureType || undefined,
  }
}
