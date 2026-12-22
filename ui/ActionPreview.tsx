import { useState } from 'react'
import { Copy, Check, ArrowUpRight, FilePenLine, History, ScanSearch } from 'lucide-react'
import { retrieve } from '../src/core/retrieve'
import type { Finding } from '../src/core/model'
import { Badge, shortDate, useApp } from './common'

export function ActionPreview({ initial }: { initial?: Finding }) {
  const { s, source } = useApp()
  const [id, choose] = useState(
    initial?.id ?? s.findings.find((f) => f.kind === 'Potential missing step')?.id ?? s.findings[0]?.id,
  )
  const [tab, select] = useState(0)
  const [copied, copy] = useState('')
  const f = s.findings.find((f) => f.id === id)
  if (!f) return <p>Run an analysis first to preview the evidence behind a finding.</p>
  const actions = [
    { label: 'Evidence', icon: ScanSearch, name: 'getFindingEvidence' },
    { label: 'Recurrences', icon: History, name: 'getRecurringFailures' },
    { label: 'Draft note', icon: FilePenLine, name: 'draftProcedureAmendment' },
  ] as const
  const result =
    tab === 0
      ? retrieve('getFindingEvidence', s, '', id)
      : tab === 1
        ? retrieve('getRecurringFailures', s, f.equipment)
        : retrieve('draftProcedureAmendment', s, '', id)
  const prompt = [
    'Show the evidence for sample finding ' + id + '. Cite each issue and the SOP version.',
    'Investigate recurring sample failures on ' +
      f.equipment +
      '. Which reports followed a closure? Separate observations from possible causes.',
    'Draft a review note for sample finding ' + id + '. Cite the source issues and leave it unsaved.',
  ][tab]
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt)
      copy('Copied')
    } catch {
      copy('Select the text to copy')
    }
  }
  return (
    <div className="action-preview">
      <p>Local preview of the data available to Unwritten in Rovo. Live chat requires Atlassian.</p>
      <select
        aria-label="Finding"
        value={id}
        onChange={(e) => {
          choose(e.target.value)
          copy('')
        }}
      >
        {s.findings.map((item) => (
          <option value={item.id} key={item.id}>
            {item.equipment} · {item.title}
          </option>
        ))}
      </select>
      <div className="trace-tabs">
        {actions.map(({ label, icon: Icon }, i) => (
          <button
            type="button"
            key={label}
            aria-pressed={tab === i}
            onClick={() => {
              select(i)
              copy('')
            }}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>
      <section className="action-data">
        <div className="action-name">
          <code>{actions[tab].name}</code>
          <small>Read only</small>
        </div>
        {Array.isArray(result) ? (
          result.length ? (
            result.map((group) => (
              <div key={group.id}>
                <h3>{group.title}</h3>
                <p>{group.returns} returns after closure · Root cause unconfirmed</p>
                {group.timeline.map((t) => (
                  <button key={t.key} onClick={() => source(t.key)}>
                    <strong>{t.key}</strong>
                    <span>{shortDate(t.opened, true)}</span>
                    <span>{t.status}</span>
                    <ArrowUpRight size={15} />
                  </button>
                ))}
              </div>
            ))
          ) : (
            <p>No recurring reports for {f.equipment}.</p>
          )
        ) : 'draft' in result ? (
          <div>
            <Badge text="Expert review required" />
            <p className="unsaved">{result.draft}</p>
            <small>Unsaved · {result.sources.join(' · ')}</small>
          </div>
        ) : result.finding ? (
          <div>
            <h3>
              {result.procedure
                ? result.procedure.id + ' · v' + result.procedure.version
                : 'Procedure unavailable'}{' '}
              · {result.finding.kind}
            </h3>
            <p>
              {result.finding.keys.length} incidents · {result.finding.authors.length} contributors ·{' '}
              {result.finding.strength} evidence
            </p>
            {result.finding.evidence.map((e, i) => (
              <button key={i} onClick={() => source(e.key, e.id)}>
                <strong>{e.key}</strong>
                <span>
                  {e.text}
                  <small>{e.contributor ?? 'Unknown'}</small>
                </span>
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
        ) : null}
      </section>
      <details>
        <summary>Inspect returned data</summary>
        <pre>{JSON.stringify(result, null, 2)}</pre>
      </details>
      <div className="record">
        <div className="actions">
          <b>Try in Rovo Chat</b>
          <span className="spacer" />
          <button onClick={copyPrompt} className="link">
            {copied === 'Copied' ? <Check size={15} /> : <Copy size={15} />}
            {copied || 'Copy prompt'}
          </button>
        </div>
        <p>{prompt}</p>
      </div>
    </div>
  )
}
