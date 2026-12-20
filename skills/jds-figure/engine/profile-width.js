// Keep an allowed interval distinct from a preset canvas width.
export function columnLabel(profile, column) {
  const width = profile.columnWidthsMm[column]
  if (width != null) return String(width)
  const range = profile.widthRangeMm?.[column] || profile.widthRangeMm?.any
  if (!range) return '—'
  const { min, max, gt, lt } = range
  if (min != null && max != null) return min + '–' + max
  const lower = gt != null ? '> ' + gt : min != null ? '≥ ' + min : ''
  const upper = lt != null ? '< ' + lt : max != null ? '≤ ' + max : ''
  return [lower, upper].filter(Boolean).join(', ') || '—'
}
