import React, { useEffect, useRef, useState } from 'react'
import { Icon } from './icon.jsx'
import { PublicationPicker } from './publication-picker.jsx'

export function Sheet({ t, title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog className="wf-sheet" ref={ref} onCancel={close} aria-label={title}>
      <div className="wf-row">
        <h2>{title}</h2>
        <button onClick={close} aria-label={t('Close', '关闭')}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function PlanDialog({ t, state, kind, item, parent, base, close, api, refresh }) {
  const type = kind === 'asset' ? 'source' : kind
  const initial = {
    brief: base.brief,
    story: { story: base.story },
    source: kind === 'asset' ? { name: item.name, kind: item.mime, location: item.path } : item,
    figure: item || { panels: [] },
    panel: item || { sources: [] },
  }
  const [draft, set] = useState(() => ({ id: crypto.randomUUID().slice(0, 10), ...initial[type] }))
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const [confirm, ask] = useState(false)
  const stale = base.revision !== state.workflow.plan.revision
  const headers = {
    brief: t('Research brief', '研究需求与限制'),
    story: t('Narrative', '阅读顺序与叙事'),
    source: t('Source', '资料条目'),
    figure: t('Figure', '图件分工'),
    panel: t('Panel', '面板设计'),
  }
  const change = (key, value) => set({ ...draft, [key]: value })
  const field = (key, label, placeholder = '', required = false, multi = false) => {
    const Tag = multi ? 'textarea' : 'input'
    return (
      <label>
        {label}
        <Tag
          value={draft[key] ?? ''}
          maxLength={8000}
          required={required}
          placeholder={placeholder}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
    )
  }
  function replace(list, remove) {
    if (remove) return list.filter((v) => v.id !== draft.id)
    return item && kind !== 'asset' ? list.map((v) => (v.id === draft.id ? draft : v)) : [...list, draft]
  }
  async function save(remove = false) {
    const content = { reason: (remove ? t('Remove ', '移除') : t('Edit ', '编辑')) + headers[type] }
    if (type === 'brief') content.brief = draft
    if (type === 'story') content.story = draft.story
    if (type === 'source') content.sources = replace(base.sources, remove)
    if (type === 'figure') {
      content.figures = replace(base.figures, remove)
      if (remove && item.id === base.core) content.core = ''
    }
    if (type === 'panel')
      content.figures = base.figures.map((f) =>
        f.id === parent.id ? { ...f, panels: replace(f.panels, remove) } : f,
      )
    wait(true)
    try {
      await api('plan', { revision: base.revision, content })
      await refresh()
      close()
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  const inUse =
    type === 'source' && base.figures.some((f) => f.panels.some((p) => p.sources.includes(draft.id)))
  return (
    <Sheet t={t} title={headers[type]} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        {type === 'brief' && (
          <>
            {field('question', t('Research question or purpose', '研究问题或用途'), '', true, true)}
            {field(
              'scope',
              t('Scope', '交付范围'),
              t('One plot, a plate or a paper series', '单图、组图、整套论文主图…'),
            )}
            {field(
              'types',
              t('Visual forms', '绘图类型'),
              t('Data, mechanism, process, 3D…', '数据图、机理、流程、三维、混合…'),
            )}
            {field(
              'comparison',
              t('Methods and comparisons', '方法与比较条件'),
              t('Units, groups, mechanism, controls', '量纲、分组、机制、对照或空间关系'),
              false,
              true,
            )}
            {field('limits', t('Known limits', '证据边界与缺口'), '', false, true)}
            <PublicationPicker t={t} state={state} value={draft} change={(patch) => set({ ...draft, ...patch })} />
            <label>
              {t('Column', '目标栏宽')}
              <select
                aria-label={t('Column', '目标栏宽')}
                value={draft.column || ''}
                onChange={(e) => change('column', e.target.value)}
              >
                <option value="">{t('Flexible', '按图选择')}</option>
                <option value="single">{t('Single', '单栏')}</option>
                <option value="double">{t('Double', '双栏')}</option>
              </select>
            </label>
          </>
        )}
        {type === 'story' &&
          field(
            'story',
            t('How should the reader follow the argument?', '读者应按什么顺序理解这些证据？'),
            '',
            false,
            true,
          )}
        {type === 'source' && (
          <>
            {field('name', t('Name', '名称'), '', true)}
            {field(
              'kind',
              t('Evidence type', '资料性质'),
              t('Measurement, simulation, citation, inference…', '实测、模拟、文献、推断、示意…'),
            )}
            {field('location', t('Reference or path', '出处或相对路径'))}
            {field(
              'detail',
              t('What it supports', '可支持的内容'),
              t('Fields, units, sample keys, references…', '字段、单位、样本键、机理或部件…'),
              false,
              true,
            )}
            {field('limits', t('Limits', '缺失、限制或授权情况'), '', false, true)}
            <small>
              {t(
                'A citation does not copy the file into the project.',
                '填写路径只登记出处，不会自动复制文件。',
              )}
            </small>
          </>
        )}
        {type === 'figure' && (
          <>
            {field('title', t('Title', '图件标题'), '', true)}
            {field('claim', t('Question or claim', '要回答的问题或支撑的论点'), '', false, true)}
            {field('layout', t('Arrangement and emphasis', '构图与视觉重点'), '', false, true)}
            {field(
              'rows',
              t('Panels per row (optional)', '每行面板数（可选）'),
              t('3+2 for three above two', '例如 3+2 表示上三下二'),
            )}
          </>
        )}
        {type === 'panel' && (
          <>
            {field('intent', t('What should the reader see?', '读者应看出的关系'), '', true)}
            {field(
              'view',
              t('Proposed view', '表达方式'),
              t('Section, scatter plot, sequence…', '剖视、散点、流程、显微图…'),
            )}
            {field('size', t('Size or weight', '计划尺寸或相对权重'))}
            <fieldset>
              <legend>{t('Linked evidence', '关联资料')}</legend>
              {!base.sources.length && (
                <small>{t('You can link sources later.', '可在添加资料后再关联。')}</small>
              )}
              {base.sources.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={draft.sources.includes(s.id)}
                    onChange={(e) =>
                      change(
                        'sources',
                        e.target.checked
                          ? [...draft.sources, s.id]
                          : draft.sources.filter((id) => id !== s.id),
                      )
                    }
                  />
                  {s.name}
                </label>
              ))}
            </fieldset>
            {field(
              'check',
              t('How to verify', '如何核对'),
              t('Check units, scale, direction or arrow meanings…', '复算、尺度、方向或箭头含义…'),
              false,
              true,
            )}
          </>
        )}
        {stale && (
          <p role="alert">
            {t(
              'Plan updated elsewhere. Copy your text and reopen this editor.',
              '规划已在别处更新，请保留文字并重新打开编辑器。',
            )}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {inUse && (
          <small>
            {t(
              'Unlink this source from panels before deleting it.',
              '此资料已有面板引用，解除关联后可移除。',
            )}
          </small>
        )}
        <div className="wf-row">
          {item && kind !== 'asset' && (
            <button
              type="button"
              disabled={inUse || stale || busy}
              onClick={() => (confirm ? save(true) : ask(true))}
            >
              {confirm ? t('Confirm removal', '确认移除') : t('Remove', '移除')}
            </button>
          )}
          <span className="space" />
          <button type="button" onClick={close}>
            {t('Cancel', '取消')}
          </button>
          <button className="primary" disabled={busy || stale}>
            {t('Save', '保存')}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
