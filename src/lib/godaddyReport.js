// Reads GoDaddy's "Interactive Transactions Report" export and rewrites it in the
// Date / Time / Tip layout the tip calculator already reads.
//
// The export has one quoted date-time column ("Dec 19, 2026, 8:59 PM"), a status
// column and card holder names. Only Completed rows count: a declined charge still
// lists the tip the customer picked, and that money was never collected. Names are
// left out of the converted text.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

// Splits delimited text into rows of cells; quoted cells may hold the delimiter.
const splitRows = (text, delimiter) => {
  const rows = []
  let row = [], cell = '', quoted = false
  const endCell = () => { row.push(cell.trim()); cell = '' }
  const endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = [] }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch !== '"') cell += ch
      else if (text[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (ch === '"') quoted = true
    else if (ch === delimiter) endCell()
    else if (ch === '\n') endRow()
    else if (ch !== '\r') cell += ch
  }
  endRow()
  return rows
}

// 'Dec 19, 2026, 8:59 PM' -> { day: '2026-12-19', date: '12/19/2026', time: '8:59 PM' }
const readDateTime = (text) => {
  const m = text.replace(/\s+/g, ' ')
    .match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4}),? (\d{1,2}:\d{2})(?::\d{2})? ?(AM|PM)$/i)
  const month = m ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : 0
  if (!month) return null
  const pad = (n) => String(n).padStart(2, '0')
  return {
    day: `${m[3]}-${pad(month)}-${pad(m[2])}`,
    date: `${month}/${Number(m[2])}/${m[3]}`,
    time: `${m[4]} ${m[5].toUpperCase()}`,
  }
}

const readAmount = (text) => {
  const clean = (text || '').replace(/[$,\s]/g, '')
  return clean === '' ? NaN : Number(clean)
}

// Throws an Error with a message for the admin when the text can't be used.
export function convertGoDaddyReport(raw) {
  const text = raw.replace(/^\uFEFF/, '').trim()
  if (!text) throw new Error('Choose the report file or paste its contents first.')

  // Comma-separated from the file itself, tab-separated when copied out of Excel.
  const rows = splitRows(text, text.split('\n', 1)[0].includes('\t') ? '\t' : ',')
  const headers = rows[0].map((h) => h.toLowerCase())
  const dateIdx = headers.indexOf('transaction date')
  const idIdx = headers.indexOf('transaction id')
  const statusIdx = headers.indexOf('transaction status')
  const tipIdx = headers.indexOf('tip amount')
  const missing = [
    [dateIdx, 'Transaction date'], [statusIdx, 'Transaction status'], [tipIdx, 'Tip amount'],
  ].filter(([idx]) => idx < 0).map(([, name]) => name)
  if (missing.length) {
    throw new Error(`This doesn't look like the GoDaddy Interactive Transactions Report. Missing column: ${missing.join(', ')}.`)
  }

  const lines = ['Date\tTime\tTip']
  const skipped = {}
  const dailyCents = {}
  const seen = new Set()
  let completed = 0, withTips = 0, duplicates = 0, tipCents = 0

  rows.slice(1).forEach((cols, i) => {
    const status = cols[statusIdx] || 'No status'
    if (status.toLowerCase() !== 'completed') {
      skipped[status] = (skipped[status] || 0) + 1
      return
    }
    const id = idIdx >= 0 ? cols[idIdx] : ''
    if (id && seen.has(id)) { duplicates++; return }
    if (id) seen.add(id)

    // A row that can't be read stops the import: skipping it would short the baristas.
    const when = readDateTime(cols[dateIdx] || '')
    const tip = readAmount(cols[tipIdx])
    if (!when || !Number.isFinite(tip)) {
      throw new Error(`Couldn't read the ${when ? 'tip amount' : 'date'} on transaction ${i + 1}${id ? ` (ID ${id})` : ''}.`)
    }

    const cents = Math.round(tip * 100)
    completed++
    // The calculator pays out positive tips only, so the totals here match it.
    if (cents > 0) {
      withTips++
      tipCents += cents
      dailyCents[when.day] = (dailyCents[when.day] || 0) + cents
    }
    lines.push(`${when.date}\t${when.time}\t${tip.toFixed(2)}`)
  })

  if (withTips === 0) throw new Error('No completed transactions with tips were found in this report.')

  return {
    text: lines.join('\n'),
    completed,
    withTips,
    duplicates,
    skipped,
    totalTips: tipCents / 100,
    days: Object.keys(dailyCents).sort().map((day) => ({ day, tips: dailyCents[day] / 100 })),
  }
}
