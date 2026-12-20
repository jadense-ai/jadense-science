import React, { useState } from 'react'

export function profileUrl(value) {
  const url = new URLSearchParams({ id: value.conference || value.journal })
  if (value.publicationStage) url.set('stage', value.publicationStage)
  if (value.figureType) url.set('type', value.figureType)
  return (value.conference ? 'conference?' : 'journal?') + url
}

export function PublicationPicker({ t, state, value, change, disabled }) {
  const [query, search] = useState('')
  const selected = value.conference || value.journal || ''
  const groups = [[t('Journals', '期刊'), state.journals], [t('Conferences', '会议'), state.conferences]]
  const current = groups.flatMap(([, items]) => items).find((p) => p.id === selected)
  const normalize = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const term = normalize(query)
  const matches = (p) => normalize([p.name, p.id, p.series, ...(p.aliases || [])].join(' ')).includes(term)
  const results = groups.map(([name, entries]) => [name, entries.filter(matches)])
  const types = {
    color: t('Color', '彩色图'),
    grayscale: t('Grayscale', '灰度图'),
    lineArt: t('Line art', '线稿'),
    photo: t('Photograph', '照片'),
    combination: t('Combination', '组合图'),
  }
  function select(id) {
    search('')
    const conference = state.conferences.find((p) => p.id === id)
    change({ journal: conference ? '' : id, conference: conference ? id : '', publicationStage: '', figureType: '' })
  }
  const stage = value.publicationStage || current?.stages?.[0]
  const track = {
    主会论文: t('Main papers', '主会论文'),
    '主会长文、短文': t('Main long and short papers', '主会长文、短文'),
    研究论文: t('Research papers', '研究论文'),
    'Technical Papers': t('Technical Papers', '技术论文'),
    'Main Track': t('Main Track', '主赛道'),
    'Main Technical Track': t('Main Technical Track', '技术主赛道'),
    'Research Track': t('Research Track', '研究赛道'),
    'Research Tracks': t('Research Tracks', '研究赛道'),
    Research: t('Research', '研究论文'),
    Papers: t('Papers', '论文'),
  }[current?.track] || current?.track
  const figureTypes = current?.types?.[stage || 'default']
  return (
    <div className="publication-picker">
      <label>
        {t('Journal or conference', '期刊或会议')}
        <input type="search" value={query} placeholder={t('Search by name or acronym', '搜索刊名、会议或简称')}
          aria-label={t('Search profiles', '搜索投稿规范')} onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            const entries = results.flatMap(([, items]) => items)
            if (entries.length === 1) select(entries[0].id)
          }} disabled={disabled} />
      </label>
      <label>
        <select value={selected} aria-label={t('Journal or conference', '期刊或会议')} disabled={disabled}
          title={current?.name} onChange={(e) => select(e.target.value)}>
          <option value="">{t('No preset', '不套用预设')}</option>
          {current && !matches(current) && <option value={current.id}>{current.name}</option>}
          {results.map(([name, items]) => items.length > 0 && (
            <optgroup key={name} label={name}>
              {items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      {term && <small role="status">
        {results.map(([name, items]) => name + ' ' + items.length).join(' · ')}
      </small>}
      {track && <small>{track}</small>}
      {current?.stages && (
        <label>
          {t('Submission stage', '投稿阶段')}
          <select value={stage} disabled={disabled} onChange={(e) => change({ publicationStage: e.target.value, figureType: '' })}>
            {current.stages.map((s) => <option key={s} value={s}>
              {s === 'review' ? t('Review', '送审') : t('Final', '终稿')}
            </option>)}
          </select>
        </label>
      )}
      {figureTypes?.length > 0 && (
        <label>
          {t('Image type', '图件类型')}
          <select value={value.figureType || ''} disabled={disabled} onChange={(e) => change({ figureType: e.target.value })}>
            <option value="">{t('Unspecified', '未指定')}</option>
            {figureTypes.map((key) => <option key={key} value={key}>{types[key]}</option>)}
          </select>
        </label>
      )}
      {current && <small>
        <a target="_blank" rel="noreferrer" href={current.url}>{t('Author guide', '投稿指南')}</a>
        {' · '}<a target="_blank" rel="noreferrer" href={profileUrl(value)}>{t('Profile data', '规范数据')}</a>
      </small>}
    </div>
  )
}
