import { proposal } from './review'
import { analyze } from './analysis'
import { offset, type Demo, type Ticket, type Entry, type Procedure } from './model'

export const engineers = [
  'Yuki Tanaka',
  'Kenji Sato',
  'Hana Mori',
  'Daichi Ito',
  'Mei Nakamura',
  'Ren Kobayashi',
  'Aiko Yamamoto',
  'Haruto Kato',
].map((name, i) => ({ id: 'engineer-' + i, name }))
const equipment = [
  {
    unit: 'CNC-04',
    line: 1,
    id: 'SOP-104',
    title: 'Machining quality review',
    fault: 'Dimensional drift on machined housings',
    steps: [
      'Inspect the batch record',
      'Review the dimensional report',
      'Record the inspection result',
      'Archive the batch report',
      'Restore the inspection profile',
    ],
    extra: 'Compared the first piece against the reference sample',
    authors: [1, 0, 3, 1, 2, 0],
    repair: 'Restored the inspection profile',
    days: [0, 5, 14, 28, 32, 45, 52, 55, 69, 89],
    series: [0, 2, 4, 5, 8, 9],
  },
  {
    unit: 'PRESS-02',
    line: 1,
    id: 'SOP-112',
    title: 'Press log review',
    fault: 'Forming report offset returns',
    steps: [
      'Inspect the shift log',
      'Review the press report',
      'Record the batch reference',
      'Restore the report template',
    ],
    extra: 'Photographed the witness mark for the quality log',
    authors: [4, 3, 4, 5, 4],
    repair: 'Restored the report template',
    days: [2, 9, 18, 37, 49, 61, 68, 87],
    series: [0, 2, 3, 5, 7],
  },
  {
    unit: 'ROBOT-07',
    line: 2,
    id: 'SOP-127',
    title: 'Robot cell event review',
    fault: 'Gripper cycle mismatch',
    steps: [
      'Inspect the event log',
      'Review the cycle report',
      'Record the exception code',
      'Reset the reporting session',
    ],
    extra: 'Used the backup event ledger as a workaround',
    authors: [6, 6, 6, 6],
    repair: 'Reset the reporting session',
    days: [4, 8, 22, 29, 41, 57, 74, 84],
    series: [0, 2, 5, 7],
  },
  {
    unit: 'CONVEYOR-03',
    line: 3,
    id: 'SOP-133',
    title: 'Transfer record review',
    fault: 'Carrier tracking delay',
    steps: [
      'Inspect the carrier record',
      'Review the tracking report',
      'Record the transfer result',
      'Restore the tracking view',
    ],
    extra: 'Verified the carrier ID against the handoff sheet',
    authors: [2, 7, 5],
    repair: 'Restored the tracking view',
    days: [1, 12, 20, 33, 47, 65, 76, 81],
    series: [0, 3, 7],
  },
  {
    unit: 'INSPECTION-01',
    line: 4,
    id: 'SOP-141',
    title: 'Optical inspection report',
    fault: 'Surface image mismatch',
    steps: [
      'Inspect the image record',
      'Review the image set',
      'Record the comparison result',
      'Never use the legacy image index',
    ],
    extra: 'Used the legacy image index',
    authors: [0, 4, 2],
    repair: 'Restored the image view',
    days: [3, 11, 24, 36, 54, 62, 80],
    series: [0, 2, 6],
  },
  {
    unit: 'PACKAGING-05',
    line: 4,
    id: 'SOP-155',
    title: 'Label record review',
    fault: 'Label history mismatch',
    steps: [
      'Inspect the label record',
      'Review the packaging report',
      'Record the label identifier',
      'Archive the legacy export (obsolete)',
    ],
    extra: 'Archived the legacy export',
    authors: [7, 7],
    repair: 'Reset the label preview',
    days: [7, 16, 31, 42, 59, 73, 86],
    series: [0, 4],
  },
]
const other = [
  'Badge mismatch at sign-in',
  'Batch dashboard unavailable',
  'Duplicate entry in handover',
  'Handover link expired',
  'Missing shift annotation',
  'Unreadable report header',
]
const conditions = [
  'Before handover',
  'After the quality review',
  'During the morning review',
  'Before closing the report',
  'After the batch review',
  'During final review',
]
// Vary the language and timing while keeping every observation attributable.
const machiningNotes = [
  'Before handover, compared the first piece against the reference sample.',
  'After the quality review, I compared the first piece against the reference sample.',
  'During the morning review, we compared the first piece against our reference sample.',
  'Before closing the report, I compared the first piece against the reference sample.',
  'After the batch review, compared the first piece with a reference sample.',
  'During final review, we compared the first piece with the reference sample.',
]
const past = (s: string) =>
  s
    .replace(/^Inspect /, 'Inspected ')
    .replace(/^Review /, 'Reviewed ')
    .replace(/^Record /, 'Recorded ')
    .replace(/^Archive /, 'Archived ')
export const demoActor = engineers[0].name
export function seed(now = new Date().toISOString()): Demo {
  const start = '2026-09-01'
  const pages: Procedure[] = [],
    tickets: Ticket[] = []
  equipment.forEach((m, i) => {
    pages.push({
      equipment: m.unit,
      title: m.title,
      id: m.id,
      line: 'Line 0' + m.line,
      version: 3 + (i % 3),
      steps: [...m.steps],
    })
    let last = ''
    m.days.forEach((day, j) => {
      const k = m.series.indexOf(j),
        recurring = k >= 0
      const date = offset(start, day),
        key = 'MNT-' + (102 + day * 3 + (i % 3))
      const by = engineers[(i + j) % 8]
      const open = recurring && k === m.series.length - 1 && i < 4
      const extra =
        recurring && i === 0
          ? machiningNotes[k]
          : recurring
            ? `${conditions[k]}, ${m.extra[0].toLowerCase() + m.extra.slice(1)}.`
            : j === 1
              ? [
                  'Scanned the backup form.',
                  'Noted a possible duplicate.',
                  'Attached the temporary chart.',
                  'Saved a handover copy.',
                  'Captured the monitor reference.',
                  'Marked the folder for review.',
                ][i]
              : ''
      const fault = recurring ? m.fault : j === 7 ? 'Unassigned batch number' : other[j % other.length]
      const comments = recurring ? engineers[m.authors[k]] : by
      tickets.push({
        key,
        equipment: m.unit,
        summary: m.unit + ' · ' + fault,
        date,
        status: open ? (i ? 'Open' : 'Reopened') : 'Resolved',
        closed: open ? undefined : offset(date, 1),
        labels: [
          'maintenance',
          recurring ? ['dimensional', 'forming', 'cycle', 'transfer', 'optics', 'labels'][i] : 'records',
        ],
        links: recurring && last ? [last] : [],
        sources: [
          {
            kind: 'Description',
            text: `${fault} on lot K-${1900 + day}. ${past(m.steps[0])}.`,
            by,
            date,
          },
          { kind: 'Comment', text: `${past(m.steps[1])}. ${extra}`.trim(), by: comments, date },

          {
            kind: 'Resolution',
            text: open
              ? 'Quality disposition pending.'
              : past(m.steps[2]) + '.' + (i === 0 ? ' ' + past(m.steps[3]) + '.' : ''),
            by,
            date: open ? date : offset(date, 1),
          },
          {
            kind: 'Comment',
            text: recurring ? m.repair + '.' : 'No repeat exception on file.',
            by,
            date,
          },
        ],
      })
      if (recurring) last = key
    })
  })
  const data = { tickets: tickets.sort((a, b) => a.date.localeCompare(b.date)), pages, warnings: [] }
  const scope = {
    project: 'MNT',
    equipment: '',
    from: start,
    to: offset(start, 89),
    page: '',
    space: 'KOBE',
  }
  const report = analyze(data, scope)
  const history: Entry[] = []
  for (const [index, prefix] of [
    'Photograph',
    'Use the backup',
    'Verify the carrier',
    'Scan the backup',
    'Note a possible',
  ].entries()) {
    const f = report.findings.find((x) => x.title.startsWith(prefix))
    if (!f) continue
    const base = {
      target: f.id,
      actor: engineers[index + 1].name,
      label: f.title,
      version: pages.find((p) => p.id === f.pageId)?.version,
    }
    history.push({
      ...base,
      id: 'seed-' + index,
      at: '2026-11-30T0' + index + ':00:00Z',
      action: 'Pending review',
      note: 'Check against the latest quality records.',
    })
    if (index >= 3)
      history.push({
        ...base,
        id: 'rejected-' + index,
        at: '2026-11-30T0' + index + ':30:00Z',
        action: 'Rejected',
        note: 'One isolated report. No procedure change justified.',
      })
  }
  const accepted = report.findings.find((f) => f.title === 'Restore the image view')
  if (accepted) {
    ;(['Pending review', 'Verified', 'Draft created', 'Approved'] as const).forEach((action, i) => {
      history.push({
        target: accepted.id,
        actor: engineers[4].name,
        label: accepted.title,
        version: pages[4].version,
        id: 'approved-' + i,
        at: '2026-11-30T0' + (i + 5) + ':00:00Z',
        action,
        note: [
          'Confirm record coverage.',
          'Reviewed three reports against SOP-141.',
          'Proposed a documentation note.',
          'Approved for inclusion in the training copy.',
        ][i],
        draft: i === 2 ? proposal(accepted) : undefined,
      })
    })
  }
  return { data, scope, history, revision: 1, analyzed: now }
}
