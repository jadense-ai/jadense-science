import React, { useEffect, useState } from 'react'
import { PlanDialog, Sheet } from './plan-editor.jsx'
import { Icon } from './icon.jsx'
import { profileUrl } from './publication-picker.jsx'
import { columnLabel } from '../engine/profile-width.js'

export const stages = (t) => ({
  brief: t('Research brief', '资料整理'),
  outline: t('Figure plan', '绘图规划'),
  drafts: t('Drafts', '初稿方案'),
  canvas: t('Canvas', '正式绘制'),
  quality: t('Quality', '质量检查'),
  delivery: t('Delivery', '最终成稿'),
})

const hasExport = (record) =>
  Object.values(record.outputs).some((o) => o.available && !o.stale && !o.file.endsWith('.zip'))

function WorkflowSteps({ state, active, navigate, t }) {
  const { stage, plan, records } = state.workflow
  const main = state.boards.filter((b) => !b.proposal)
  const drafts = state.boards.length - main.length
  const checked = main.filter((b) => {
    const check = records[b.id].check
    return check && !check.stale
  }).length
  const exported = main.filter((b) => hasExport(records[b.id])).length
  const recorded = {
    brief: !!(plan.brief.question || state.project.brief || plan.sources.length),
    outline: plan.figures.length > 0,
    drafts: drafts > 0,
    canvas: main.length > 0,
    quality: checked > 0,
    delivery: exported > 0,
  }
  const count = (n, unit, zh) => n + t(' ' + unit + (n === 1 ? '' : 's'), ' ' + zh)
  // Each stage reports its own evidence. A project can skip drafts or export before a check.
  const detail = {
    brief: plan.sources.length
      ? count(plan.sources.length, 'source', '项资料')
      : t('Define scope', '明确研究问题'),
    outline: plan.figures.length
      ? count(plan.figures.length, 'figure', '张图')
      : t('Plan panels', '安排图件与面板'),
    drafts: drafts ? count(drafts, 'draft', '份候选稿') : t('Compare drafts', '对比候选稿'),
    canvas: main.length ? count(main.length, 'artboard', '块画板') : t('Edit layers', '编辑画板与图层'),
    quality: main.length
      ? t('Checked ', '已检查 ') + checked + ' / ' + main.length
      : t('Review figures', '核对图件与规格'),
    delivery: main.length
      ? t('Exported ', '已导出 ') + exported + ' / ' + main.length
      : t('Export files', '导出文件'),
  }
  const titles = stages(t)
  const compactTitles = { brief: t('Brief', null), outline: t('Plan', null) }
  function moveFocus(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const steps = [...e.currentTarget.querySelectorAll('[data-step]')]
    const index = steps.indexOf(e.target)
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: steps.length - 1 }[e.key]
    if (next == null) return
    e.preventDefault()
    steps[next]?.focus()
  }
  return (
    <nav className="wf-strip" aria-label={t('Workflow', '绘制流程')} onKeyDown={moveFocus}>
      <ol className="wf-nav">
        {Object.entries(titles).map(([name, label], i) => {
          const current = active === name
          const live = stage === name
          const status = live ? t('Current progress', '工程进度') + ' · ' : ''
          return (
            <li key={name} data-recorded={recorded[name]}>
              <button
                onClick={() => navigate(live ? null : name)}
                aria-current={current ? 'step' : undefined}
                aria-label={label}
                aria-description={status + detail[name]}
                data-step={name}
                data-live={live}
                title={status + label + ' · ' + detail[name]}
              >
                <span className="step-index">
                  {String(i + 1).padStart(2, '0')}
                  {live && !current && <span className="live-marker" />}
                </span>
                <span className="step-copy">
                  <span className="step-title">
                    {compactTitles[name] ? (
                      <>
                        <span className="step-long">{label}</span>
                        <span className="step-short">{compactTitles[name]}</span>
                      </>
                    ) : (
                      label
                    )}
                  </span>
                  <span className="step-detail">{detail[name]}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

const stamp = (date) =>
  new Date(date).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const letter = (i) => (i < 26 ? String.fromCharCode(97 + i) : i + 1)

function RecordValue({ value }) {
  if (value == null) return '—'
  if (typeof value !== 'object') return String(value)
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v !== 'object')) return value.join(' · ')
    return (
      <ul>
        {value.map((v, i) => (
          <li key={i}>
            <RecordValue value={v} />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <dl className="wf-record">
      {Object.entries(value).map(([field, v]) => (
        <div key={field}>
          <dt>{field.replace(/([a-z])([A-Z])/g, '$1 $2')}</dt>
          <dd>
            <RecordValue value={v} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function Finding({ issue, t }) {
  const value = issue.detail ?? issue.actual ?? issue.message ?? issue.with
  const policy = issue.code === 'ai-policy' && typeof value?.policy === 'object' && value.policy
  return (
    <div className="wf-issue">
      <b>{issue.code}</b> {issue.layer}{' '}
      {policy ? (
        <>
          <p>
            {t('Check the publication policy on AI images.', '请核对投稿目标的 AI 图像政策。')} {value.alternative}
          </p>
          <details>
            <summary>{policy.scope || t('Policy details', '政策详情')}</summary>
            <RecordValue value={policy} />
          </details>
        </>
      ) : (
        value != null && <RecordValue value={value} />
      )}
      {issue.code === 'gradient-order' && (
        <p>
          {t(
            'Check the colour scale. Offsets must be nondecreasing.',
            '请核对色标。渐变节点应按偏移量递增排列。',
          )}
        </p>
      )}
    </div>
  )
}

function Feedback({ t, state, feedback, showFeedback, run, busy }) {
  const [note, change] = useState('')
  const close = () => showFeedback(null)
  return (
    <Sheet title={t('Project feedback', '工程反馈')} close={close} t={t}>
      <p className="wf-muted">
        {t(
          'Saved locally. The agent reads these notes on its next context check.',
          '反馈保存在本地工程。AI 下次读取工程上下文时可看到，不会自动唤醒会话。',
        )}
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (await run('comment', { target: feedback, message: note })) change('')
        }}
      >
        <label>
          {feedback}
          <textarea
            required
            autoFocus
            value={note}
            maxLength={8000}
            onChange={(e) => change(e.target.value)}
            placeholder={t('What should change or stay the same?', '哪些要保留，哪些需要调整？')}
          />
        </label>
        <button className="primary" disabled={busy || !note.trim()}>
          {t('Save feedback', '记录反馈')}
        </button>
      </form>
      {[...(state.canvas.feedback || [])].reverse().map((n) => (
        <div className="wf-note" key={n.id}>
          <small>
            {n.target} · {stamp(n.at)} · {n.reply ? t('Answered', '已回应') : t('Open', '待回应')}
          </small>
          <p>{n.message}</p>
          {n.reply && <p className="wf-answer">{n.reply}</p>}
        </div>
      ))}
    </Sheet>
  )
}

function Journal({ t, api, brief, edit }) {
  const [info, update] = useState(null)
  useEffect(() => {
    let active = true
    update(null)
    if (brief.journal || brief.conference)
      api(profileUrl(brief))
        .then((j) => active && update(j))
        .catch(() => active && update({ failed: true }))
    return () => {
      active = false
    }
  }, [brief.journal, brief.conference, brief.publicationStage, brief.figureType])
  const font = info?.typography?.fontPt
  const stage = info?.publicationStage || info?.stage
  const unit = (n, suffix) => (typeof n === 'number' ? n + suffix : '—')
  return (
    <div className="wf-box">
      <div className="wf-row">
        <h3>
          <Icon name="journal" /> {t('Publication profile', '投稿规范')}
        </h3>
        <button onClick={edit}>{t('Change', '调整')}</button>
      </div>
      {(!brief.journal && !brief.conference) || info?.failed ? (
        <p className="wf-muted">
          {t('No profile. Use project-specific requirements.', '暂未匹配内置规则，可按项目要求绘制。')}
        </p>
      ) : (
        info && (
          <>
            <h2>{info.name}</h2>
            <p className="wf-muted">{info.scope}</p>
            <dl className="wf-specs">
              {(stage === 'review' || stage === 'final') && (
                <div>
                  <dt>{t('Submission stage', '投稿阶段')}</dt>
                  <dd>{stage === 'review' ? t('Review', '送审') : t('Final', '终稿')}</dd>
                </div>
              )}
              {[
                info.widthRangeMm?.any && !info.columnWidthsMm.single && !info.columnWidthsMm.double
                  ? [t('Width', '宽度'), columnLabel(info, 'any') + ' mm']
                  : [t('Single / double', '单栏 / 双栏'), [columnLabel(info, 'single'), columnLabel(info, 'double')].join(' / ') + ' mm'],
                info.heightWithCaptionMm
                  ? [t('Height incl. caption', '含图注高度上限'), unit(info.heightWithCaptionMm, ' mm')]
                  : [t('Height limit', '高度上限'), unit(info.maxHeightMm, ' mm')],
                [
                  t('Figure text', '图内字号'),
                  font?.min || font?.max
                    ? [font.min || '—', font.max || '—'].join('–') + ' pt'
                    : unit(font?.default, ' pt'),
                ],
                [t('Panel labels', '面板字母'), unit(info.typography?.panelLabelPt, ' pt')],
                [t('Resolution', '分辨率'), !brief.figureType && (info.resolution.byType || info.resolution.greaterThan)
                  ? t('Depends on image type', '按图件类型确定')
                  : (info.outputDpiExclusive ? '> ' : '') + unit(info.outputMinDpi, ' dpi')],
              ].map(([title, v]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <details>
              <summary>{t('Format and image policies', '文件格式与图像政策')}</summary>
              <div>
                <RecordValue
                  value={
                    info.formats?.preferredVector || info.formats?.accepted || info.formats?.requiredOneOf || info.formats
                  }
                />
              </div>
              <div>
                <RecordValue
                  value={
                    info.aiImagePolicy?.notes || info.aiImagePolicy?.scope || info.aiImagePolicy?.generative
                  }
                />
              </div>
              {Array.isArray(info.notes) &&
                info.notes.map((n, i) => (
                  <div key={i}>
                    <RecordValue value={n} />
                  </div>
                ))}
            </details>
            <small>
              <a href={info.sources[0].url} target="_blank" rel="noreferrer">{t('Author guide', '投稿指南')}</a>{' · '}
              {t(
                'Bundled profile. A dash means unspecified.',
                '内置规则，横线表示未指定。投稿前请核对官方要求。',
              )}
            </small>
          </>
        )
      )}
    </div>
  )
}

function Inventory({ t, data, sources, edit }) {
  const [query, filter] = useState('')
  const [size, more] = useState(12)
  const indexed = new Set(sources.map((s) => s.location))
  const matches = data.entries.filter((e) => e.path.toLowerCase().includes(query.trim().toLowerCase()))
  const labels = {
    removed: t('Removed', '移除'),
    modified: t('Size or time changed', '时间或大小变化'),
    added: t('Added', '新增'),
  }
  return (
    <div className="wf-box">
      <div className="wf-row">
        <h3>
          {t('Input files', '输入文件')} · {data.folder}
        </h3>
        <small>{stamp(data.at)}</small>
      </div>
      <div className="wf-tags">
        {Object.entries(data.counts).map(([ext, n]) => (
          <span key={ext}>
            {ext || '—'} · {n}
          </span>
        ))}
      </div>
      {!!data.changed && (
        <details>
          <summary>
            {t('Changes since previous scan', '距上次索引有变化')} · {data.changed}
          </summary>
          {data.changes.slice(0, 50).map((c) => (
            <p key={c.path}>
              {labels[c.change]} · {c.path}
            </p>
          ))}
          {data.changed > 50 && <small>{t('Showing first 50', '显示前 50 项')}</small>}
        </details>
      )}
      <details>
        <summary>
          {t('Browse file list', '查看文件清单')} · {data.total}
        </summary>
        <input
          className="wf-search wide"
          type="search"
          placeholder={t('Filter paths', '按路径过滤')}
          value={query}
          onChange={(e) => {
            filter(e.target.value)
            more(12)
          }}
        />
        {matches.slice(0, size).map((file) => (
          <div className="wf-row" key={file.path}>
            <span>
              {file.path} · {Math.ceil(file.bytes / 1024)} KB
            </span>
            <button
              disabled={indexed.has(file.path)}
              onClick={() =>
                edit('asset', { name: file.path.split('/').at(-1), path: file.path, mime: file.type })
              }
            >
              {t('Index', '加入索引')}
            </button>
          </div>
        ))}
        {size < matches.length && (
          <button onClick={() => more(size + 30)}>{t('Show more', '显示更多')}</button>
        )}
      </details>
    </div>
  )
}

function Brief({ t, state, edit, notes, go }) {
  const { brief, sources, figures } = state.workflow.plan
  const [filter, search] = useState('')
  const assets = Object.values(state.project.assets)
  return (
    <>
      <div className="wf-box wf-question">
        <div className="wf-row">
          <b>{t('Research question', '研究问题')}</b>
          <button className={!brief.question ? 'primary' : undefined} onClick={() => edit('brief')}>
            <Icon name="edit" /> {t('Edit brief', '编辑需求')}
          </button>
        </div>
        <h2>
          {brief.question ||
            state.project.brief ||
            t('What should the reader understand?', '读者看完图，应该理解什么？')}
        </h2>
        <div className="wf-tags">
          {[
            brief.scope,
            brief.types,
            brief.column === 'double'
              ? t('Double column', '双栏')
              : brief.column === 'single'
                ? t('Single column', '单栏')
                : brief.column,
          ]
            .filter(Boolean)
            .map((s, i) => (
              <span key={i}>{s}</span>
            ))}
        </div>
        {!brief.question && (
          <p className="wf-muted">
            {t(
              'Start with a question or open a canvas. Saved work by your agent will appear here.',
              '可以先补充需求，也可以直接画图。AI 整理的资料与规划会在这里同步显示。',
            )}
          </p>
        )}
        {(brief.comparison || brief.limits) && (
          <dl className="wf-facts">
            {brief.comparison && (
              <>
                <dt>{t('Design', '比较与方法')}</dt>
                <dd>{brief.comparison}</dd>
              </>
            )}
            {brief.limits && (
              <>
                <dt>{t('Evidence limits', '证据边界')}</dt>
                <dd>{brief.limits}</dd>
              </>
            )}
          </dl>
        )}
      </div>
      {state.inventory && <Inventory {...{ t, data: state.inventory, sources, edit }} />}
      <div className="wf-box">
        <div className="wf-row">
          <h3>
            {t('Source index', '资料索引')} <small>{sources.length}</small>
          </h3>
          <button className="wf-outline" onClick={() => edit('source')}>
            <Icon name="plus" /> {t('Add source', '添加资料')}
          </button>
        </div>
        {sources.length > 3 && (
          <input
            className="wf-search"
            type="search"
            value={filter}
            placeholder={t('Find a variable, source or path', '搜索变量、资料或路径')}
            onChange={(e) => search(e.target.value)}
          />
        )}
        {!sources.length && (
          <p className="wf-muted">
            {t(
              'Index measurements, models, references or design constraints. A schematic can cite an author’s description.',
              '可以索引实验数据、模拟、文献或设计约束。示意图也可以直接引用作者描述。',
            )}
          </p>
        )}
        {sources
          .filter((s) => Object.values(s).join(' ').toLowerCase().includes(filter.trim().toLowerCase()))
          .map((s) => {
            const uses = figures.flatMap((f, i) =>
              f.panels.flatMap((p, j) => (p.sources.includes(s.id) ? [i + 1 + letter(j)] : [])),
            )
            return (
              <div key={s.id} className="wf-source">
                <Icon name="source" />
                <div className="wf-row">
                  <strong>{s.name}</strong>
                  <div>
                    <button onClick={() => notes('source/' + s.id + ' · ' + s.name)}>
                      {t('Comment', '反馈')}
                    </button>
                    <button onClick={() => edit('source', s)}>{t('Edit', '编辑')}</button>
                  </div>
                </div>
                <small>{[s.kind, s.location].filter(Boolean).join('  ·  ')}</small>
                {s.detail && <p>{s.detail}</p>}
                {s.limits && <p className="wf-caution">{s.limits}</p>}
                {uses.length ? (
                  <button className="wf-link" onClick={() => go('outline')}>
                    {t('Panels ', '用于面板 ')}
                    {uses.join(' · ')} <Icon name="arrow" />
                  </button>
                ) : (
                  <small>{t('No linked panels', '尚未关联面板')}</small>
                )}
              </div>
            )
          })}
        {!!assets.length && (
          <details>
            <summary>
              {t('Registered files', '已登记文件')} · {assets.length}
            </summary>
            {assets.map((s) => (
              <div className="wf-row" key={s.path}>
                <span>{s.name}</span>
                <button
                  disabled={sources.some((r) => r.location === s.path)}
                  onClick={() => edit('asset', s)}
                >
                  {t('Index', '加入索引')}
                </button>
              </div>
            ))}
          </details>
        )}
      </div>
    </>
  )
}

function PanelMap({ t, figure, edit }) {
  const counts = (figure.rows || '').split('+').map(Number)
  const mapped =
    counts.every((n) => Number.isInteger(n) && n > 0) &&
    counts.reduce((sum, n) => sum + n, 0) === figure.panels.length
  if (!mapped)
    return figure.rows ? (
      <small className="wf-caution">
        {t('Panel counts differ from the row plan.', '面板数量与分行规划不一致。')}
      </small>
    ) : null
  let offset = 0
  return (
    <div className="wf-map" aria-label={t('Planned arrangement', '布局草图')}>
      {counts.map((n, row) => {
        const start = offset
        offset += n
        return (
          <div key={row}>
            {figure.panels.slice(start, offset).map((p, i) => (
              <button key={p.id} onClick={() => edit('panel', p, figure)} title={p.intent}>
                <b>{letter(start + i)}</b>
                <span>{p.view || p.intent}</span>
              </button>
            ))}
          </div>
        )
      })}
    </div>
  )
}

function Outline({ t, state, edit, notes, openBoard, save, busy }) {
  const { plan, timing } = state.workflow
  const { figures, story, sources, core } = plan
  const descriptions = {
    missing: t('Outline in progress', '大纲尚待补充'),
    before: t('Outlined before the first board', '首块画板前已有大纲'),
    planned: t('Planning before drawing', '绘制前规划'),
    after: t('Outline added after drawing started', '开始绘制后补录大纲'),
    unknown: t('Earlier board timing unavailable', '旧画板缺少时间记录'),
  }
  const reorder = (i, delta) => {
    const next = [...figures]
    next.splice(i + delta, 0, ...next.splice(i, 1))
    save({ figures: next }, t('Reorder figures', '调整阅读顺序'))
  }
  return (
    <>
      <div className="wf-box wf-question">
        <div className="wf-row">
          <b>{t('Reading order', '阅读顺序')}</b>
          <button onClick={() => edit('story')}>
            <Icon name="edit" /> {t('Edit narrative', '编辑叙事')}
          </button>
        </div>
        <h2>
          {story || plan.brief.question || t('Plan the argument before drawing', '先确定读图顺序与证据分工')}
        </h2>
        <small>
          {descriptions[timing]} · {figures.length} {t('figures', '张图')} ·{' '}
          {figures.reduce((n, f) => n + f.panels.length, 0)} {t('panels', '个面板')}
        </small>
      </div>
      {figures.map((f, index) => {
        const linked = state.boards.filter((b) => !b.proposal && b.figureId === f.id)
        const target = 'figure/' + f.id
        return (
          <div key={f.id} className="wf-box wf-figure">
            <div className="wf-row">
              <div className="wf-row-title">
                <b className="wf-number">FIG. {String(index + 1).padStart(2, '0')}</b>
                {f.id === core ? (
                  <span className="wf-badge">{t('Core figure', '核心图')}</span>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => save({ core: f.id }, t('Set core figure', '切换核心图'))}
                  >
                    {t('Make core', '设为核心')}
                  </button>
                )}
              </div>
              <div>
                <button
                  aria-label={t('Move up', '上移')}
                  disabled={!index || busy}
                  onClick={() => reorder(index, -1)}
                >
                  <Icon name="up" />
                </button>
                <button
                  aria-label={t('Move down', '下移')}
                  disabled={index === figures.length - 1 || busy}
                  onClick={() => reorder(index, 1)}
                >
                  <Icon name="down" />
                </button>
                <button onClick={() => edit('figure', f)}>{t('Edit figure', '编辑图件')}</button>
              </div>
            </div>
            <h2>{f.title}</h2>
            <p>{f.claim}</p>
            {f.layout && <small>{f.layout}</small>}
            <PanelMap t={t} figure={f} edit={edit} />
            <div className="wf-panels">
              {f.panels.map((p, j) => (
                <div className="wf-panel" key={p.id}>
                  <div className="wf-row">
                    <strong>
                      <span>{letter(j)}</span> {p.intent}
                    </strong>
                    <button
                      aria-label={t('Comment on panel ', '反馈面板 ') + letter(j)}
                      onClick={() => notes(target + '/' + p.id + ' · ' + p.intent)}
                    >
                      <Icon name="message" />
                    </button>
                  </div>
                  <p>{[p.view, p.size].filter(Boolean).join(' · ')}</p>
                  <div className="wf-tags">
                    {p.sources.map((key) => {
                      const source = sources.find((s) => key === s.id)
                      return (
                        <button key={key} title={source.location} onClick={() => edit('source', source)}>
                          {source.name}
                        </button>
                      )
                    })}
                  </div>
                  {p.check && (
                    <small>
                      {t('Verify', '核对')} · {p.check}
                    </small>
                  )}
                  <button className="wf-link" onClick={() => edit('panel', p, f)}>
                    {t('Edit panel', '编辑面板')}
                  </button>
                </div>
              ))}
            </div>
            <div className="wf-row">
              <button className="wf-outline" onClick={() => edit('panel', null, f)}>
                <Icon name="plus" /> {t('Add panel', '添加面板')}
              </button>
              <button onClick={() => notes(target + ' · ' + f.title)}>
                {t('Comment on figure', '图件反馈')}
              </button>
              {linked.map((b) => (
                <button className="wf-link" key={b.id} onClick={() => openBoard(b)}>
                  {t('Canvas', '打开画板')} · {b.title} <Icon name="arrow" />
                </button>
              ))}
            </div>
          </div>
        )
      })}
      {!!figures.length && (
        <button className="wf-add" onClick={() => edit('figure')}>
          <Icon name="plus" /> {t('Add a figure', '新增图件')}
        </button>
      )}
    </>
  )
}

function CanvasPrompt({ t, go, drafts }) {
  return (
    <div className="wf-box wf-empty">
      <Icon name={drafts ? 'drafts' : 'plan'} />
      <h2>{drafts ? t('No drafts yet', '还没有候选稿') : t('No artboards yet', '还没有画板')}</h2>
      <p className="wf-muted">
        {drafts
          ? t('Saved drafts will appear here for comparison.', '保存候选稿后，即可在这里对照选稿。')
          : t('Create an artboard to check or export a figure.', '创建画板后，就可以检查和导出图件。')}
      </p>
      <button className="primary" onClick={() => go('canvas')}>
        {t('Open canvas', '打开画板')} <Icon name="arrow" />
      </button>
    </div>
  )
}

function Drafts({ state, t, run, openBoard, busy, notes, view, go }) {
  const drafts = state.boards.filter((b) => b.proposal)
  const rounds = [...new Set(drafts.map((b) => b.proposal))]
  const [round, setRound] = useState('')
  const current = round || state.project.round || rounds.at(-1)
  const list = drafts.filter((b) => b.proposal === current)
  const picked = state.boards.find((b) => b.id === state.project.chosen)?.choice
  if (!list.length) return <CanvasPrompt t={t} go={go} drafts />
  return (
    <>
      {rounds.length > 1 && (
        <label>
          {t('Proposal', '方案批次')}
          <select value={current} onChange={(e) => setRound(e.target.value)}>
            {rounds.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="wf-drafts">
        {list.map((b, i) => (
          <div className="wf-box" key={b.id} data-selected={picked?.board === b.id}>
            <div className="wf-row">
              <b className="wf-number">
                {t('DRAFT', '方案')} {letter(i).toUpperCase()}
              </b>
            </div>
            <button className="wf-art" onClick={() => openBoard(b)}>
              <img src={view(b)} alt={b.title} />
            </button>
            <h3>{b.title}</h3>
            {b.rationale && <p>{b.rationale}</p>}
            {b.tradeoff && (
              <p className="wf-muted">
                {t('Trade-off', '取舍')} · {b.tradeoff}
              </p>
            )}
            <div className="wf-row">
              <button onClick={() => notes('board/' + b.id + ' · ' + b.title)}>{t('Comment', '反馈')}</button>
              <button
                className="primary"
                disabled={busy || picked?.board === b.id}
                onClick={async () => {
                  const chosen = await run('choose', { board: b.id })
                  if (chosen) openBoard({ ...b, id: chosen.id })
                }}
              >
                {picked?.board === b.id ? (
                  <>
                    <Icon name="check" /> {t('Selected', '已选用')}
                  </>
                ) : (
                  t('Use draft', '选用此稿')
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
      {picked?.rationale && (
        <p className="wf-box">
          {t('Choice rationale', '选稿理由')} · {picked.rationale}
        </p>
      )}
    </>
  )
}

function Results({ state, t, run, openBoard, busy, notes, view, active, go, include }) {
  const main = state.boards.filter((b) => !b.proposal)
  const list = include || !main.length ? state.boards : main
  const qa = active === 'quality'
  return (
    <>
      {!list.length && <CanvasPrompt t={t} go={go} />}
      {list.map((b) => {
        const { check, review, outputs } = state.workflow.records[b.id]
        const target = 'board/' + b.id + ' · ' + b.title
        return (
          <div key={b.id} className="wf-box wf-result">
            <button className="wf-art" onClick={() => openBoard(b)}>
              <img src={view(b)} alt={b.title} />
            </button>
            <div>
              <small>
                {b.proposal ? t('Draft', '候选稿') : t('Figure', '图件')} · v{b.version} ·{' '}
                {b.printWidthMm.toFixed(1)} × {((b.printWidthMm * b.height) / b.width).toFixed(1)} mm ·{' '}
                {b.journal || b.conference || t('Unspecified', '未指定投稿目标')}
              </small>
              <h3>{b.title || b.id}</h3>
              <p className={!check || check.stale || check.count ? 'wf-caution' : 'wf-muted'}>
                {t('Automatic check', '自动检查')} ·{' '}
                {!check
                  ? t('Not run', '未运行')
                  : (check.stale ? t('Outdated · ', '需复查 · ') : '') +
                    'v' +
                    check.version +
                    ' · ' +
                    check.count +
                    t(' findings', ' 项提示')}
              </p>
              {qa && check && (
                <>
                  {check.issues.map((issue, k) => (
                    <Finding key={k} issue={issue} t={t} />
                  ))}
                  {check.count > check.issues.length && (
                    <small>
                      {t('First 100 shown. See full CLI report.', '仅显示前 100 项，完整记录见命令行输出。')}
                    </small>
                  )}
                  <small>
                    {stamp(check.at)} {check.dpi && ' · ' + check.dpi + ' dpi'}
                  </small>
                  {!!check.unchecked.length && (
                    <p className="wf-muted">
                      {t('Outside this check', '自动检查未覆盖')} · {check.unchecked.join(' / ')}
                    </p>
                  )}
                </>
              )}
              {review ? (
                <>
                  <b>
                    {t('Agent notes', 'AI 核对记录')} · v{review.version}{' '}
                    {review.stale && t('Outdated', '需更新')}
                  </b>
                  {qa && review.science && (
                    <p>
                      {t('Evidence', '证据')} · {review.science}
                    </p>
                  )}
                  {qa && review.visual && (
                    <p>
                      {t('Visual', '读图')} · {review.visual}
                    </p>
                  )}
                  {review.remaining && (
                    <p className="wf-caution">
                      {t('Outstanding', '未完成')} · {review.remaining}
                    </p>
                  )}
                  {review.caption && (
                    <p>
                      {t('Caption', '图注')} · {review.caption}
                    </p>
                  )}
                </>
              ) : (
                <small>{t('No agent review or caption recorded.', '尚无 AI 核对或图注记录。')}</small>
              )}
              {!qa &&
                Object.values(outputs).map((o) => (
                  <div key={o.file} className="wf-file">
                    {o.available ? (
                      <a href={'download?name=' + encodeURIComponent(o.file)} download>
                        {o.file}
                      </a>
                    ) : (
                      <span>
                        {o.file} · {t('Missing', '文件缺失')}
                      </span>
                    )}
                    <small>
                      v{o.version} · {Math.ceil(o.bytes / 1024)} KB {o.stale && t(' · Outdated', ' · 旧版本')}{' '}
                      {o.issues.join(', ')}
                    </small>
                  </div>
                ))}
              <div className="wf-row">
                <button onClick={() => notes(target)}>{t('Comment', '反馈')}</button>
                <button onClick={() => openBoard(b)}>{t('Open canvas', '打开画板')}</button>
                {qa ? (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => run('check', { board: b.id, version: b.version })}
                  >
                    {t('Run check', '运行检查')}
                  </button>
                ) : (
                  <button className="primary" onClick={() => openBoard(b, true)}>
                    {t('Export…', '导出…')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </>
  )
}

function Sidebar({ state, t, active, api, edit, go, notes }) {
  const { gaps, plan } = state.workflow
  const [old, read] = useState(null)
  const labels = {
    question: t('Define the question', '补充研究问题'),
    story: t('Explain reading order', '说明阅读顺序'),
    outline: t('Plan the figures', '安排图件分工'),
    core: t('Pick the core figure', '指定核心图'),
    figure: t('Add a claim and panels', '补充论点或面板'),
    sources: t('Link evidence', '关联资料'),
    view: t('Choose a visual approach', '描述视觉表达'),
    check: t('Specify a verification', '明确核对方法'),
  }
  return (
    <div className="wf-side">
      {active === 'brief' && <Journal {...{ t, api, brief: plan.brief }} edit={() => edit('brief')} />}
      {!!plan.figures.length && active !== 'brief' && (
        <div className="wf-box">
          <h3>
            <Icon name="plan" /> {t('Planned figures', '图件进度')}
          </h3>
          {!!state.workflow.pending.length && (
            <small>
              {t('Link existing artboards in the canvas inspector.', '可在画板检查器中关联已有图件。')}
            </small>
          )}
          {plan.figures.map((f, i) => {
            const members = state.boards.filter((b) => b.figureId === f.id && !b.proposal)
            const recs = members.map((b) => state.workflow.records[b.id])
            const done = recs.filter(hasExport).length
            return (
              <div key={f.id} className="wf-entry">
                <b>
                  {i + 1}　{f.title}
                </b>
                <small>
                  {members.length
                    ? t('Exported ', '已导出 ') + done + ' / ' + members.length
                    : state.boards.some((b) => b.figureId === f.id)
                      ? t('Drafts', '已有草稿')
                      : t('No linked board', '尚未关联画板')}
                </small>
              </div>
            )
          })}
        </div>
      )}
      <div className="wf-box">
        <h3>
          <Icon name="prompt" /> {t('Planning prompts', '规划提示')} <small>{gaps.length}</small>
        </h3>
        {!!gaps.length && (
          <small>{t('Suggestions only. Drawing stays available.', '提示不阻断绘制。')}</small>
        )}
        {gaps.slice(0, 8).map((g, k) => {
          const f = plan.figures.find((o) => o.id === g.figure)
          const p = f?.panels.find((o) => o.id === g.panel)
          return (
            <button
              className="wf-hint"
              key={k}
              onClick={() => {
                if (p) edit('panel', p, f)
                else if (f) edit('figure', f)
                else if (g.code === 'core') go('outline')
                else edit({ question: 'brief', story: 'story', outline: 'figure' }[g.code])
              }}
            >
              <span>
                {labels[g.code]} {f && ' · ' + f.title}
                {p && ' / ' + letter(f.panels.indexOf(p))}
              </span>
              <Icon name="forward" />
            </button>
          )
        })}
        {!gaps.length && (
          <p>{t('Key fields filled. Verify the underlying evidence.', '主要字段已填写，证据仍需核对。')}</p>
        )}
      </div>
      {!!plan.revision && (
        <div className="wf-box">
          <h3>
            <Icon name="history" /> {t('Plan history', '规划记录')}
          </h3>
          {[...plan.revisions].reverse().map((r) => (
            <button
              className="wf-history"
              key={r.revision}
              onClick={async () => {
                try {
                  read(await api('plan?revision=' + r.revision))
                } catch (e) {
                  read({ error: e.message })
                }
              }}
            >
              <b>
                v{r.revision}　{r.author === 'user' ? t('User', '用户') : 'AI'}
              </b>{' '}
              <small>{stamp(r.at)}</small>
              {r.reason && <span>{r.reason}</span>}
            </button>
          ))}
        </div>
      )}
      {old && (
        <Sheet
          t={t}
          close={() => read(null)}
          title={t('Plan snapshot', '规划快照') + ' · v' + (old.revision || '—')}
        >
          {old.error || (
            <>
              <h2>{old.brief.question}</h2>
              <p>{old.story}</p>
              {old.figures.map((f) => (
                <div key={f.id}>
                  <h3>{f.title}</h3>
                  <p>{f.claim}</p>
                  {f.panels.map((p) => (
                    <p key={p.id}>
                      {p.intent} · {p.view}
                    </p>
                  ))}
                </div>
              ))}
              <details>
                <summary>{t('Full record', '完整记录')}</summary>
                <pre>{JSON.stringify(old, null, 2)}</pre>
              </details>
            </>
          )}
        </Sheet>
      )}
      <button className="wf-link" onClick={() => notes(stages(t)[active])}>
        <Icon name="message" /> {t('Leave feedback', '给 AI 留言')}
      </button>
    </div>
  )
}

export function Workspace(props) {
  const { state, active, navigate, run, t, feedback, showFeedback } = props
  const [dialog, present] = useState(null)
  const { plan } = state.workflow
  const edit = (kind, item, parent) => present({ kind, item, parent, base: plan })
  const save = (content, reason) => run('plan', { revision: plan.revision, content: { ...content, reason } })
  const go = (name) => navigate(name)
  const common = { ...props, edit, save, notes: showFeedback, go }
  const views = { brief: Brief, outline: Outline, drafts: Drafts, quality: Results, delivery: Results }
  const View = views[active]
  return (
    <>
      <WorkflowSteps {...{ state, active, navigate, t }} />
      {View && <StagePage key={active} View={View} {...common} />}
      {dialog && <PlanDialog {...props} {...dialog} close={() => present(null)} />}
      {feedback && <Feedback {...props} />}
    </>
  )
}

function StagePage({ View, ...common }) {
  const { active, state, t, edit, go } = common
  const { plan } = state.workflow
  const [include, toggle] = useState(false)
  return (
    <main className="wf-scroll" aria-labelledby="stage-title">
      <div className="wf-wrap">
        <div className="wf-heading">
          <div className="wf-row-title">
            <h1 id="stage-title">{stages(t)[active]}</h1>
            {!!plan.revision && <small>{t('Plan v', '规划 v') + plan.revision}</small>}
          </div>
          {active === 'outline' && (
            <button className="primary" onClick={() => edit('figure')}>
              <Icon name="plus" /> {t('Add figure', '新增图件')}
            </button>
          )}
          {active === 'brief' && (
            <button className={plan.brief.question ? 'primary' : 'wf-outline'} onClick={() => go('outline')}>
              {t('View plan', '查看规划')} <Icon name="arrow" />
            </button>
          )}
          {View === Results &&
            state.boards.some((b) => b.proposal) &&
            state.boards.some((b) => !b.proposal) && (
              <label className="wf-include">
                <input type="checkbox" checked={include} onChange={(e) => toggle(e.target.checked)} />
                {t('Include drafts', '包含候选稿')}
              </label>
            )}
        </div>
        {state.errors?.map((e) => (
          <p className="wf-caution" key={e.file}>
            {e.file} · {e.error}
          </p>
        ))}
        <div className={active === 'drafts' ? 'wf-wide' : 'wf-columns'}>
          <div className="wf-stack">
            <View {...common} include={include} />
          </div>
          {active !== 'drafts' && <Sidebar {...common} />}
        </div>
      </div>
    </main>
  )
}
