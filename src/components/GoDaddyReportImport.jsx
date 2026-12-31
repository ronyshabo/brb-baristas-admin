import { useState } from 'react'
import { convertGoDaddyReport } from '../lib/godaddyReport'

// Reads GoDaddy's Interactive Transactions Report and runs the tip calculation on it.
function GoDaddyReportImport({ onCalculate }) {
  const [pasted, setPasted] = useState('')
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')

  const read = (text) => {
    try {
      setReport(convertGoDaddyReport(text))
      setError('')
    } catch (err) {
      setReport(null)
      setError(err.message)
    }
  }

  const handleFile = async (e) => {
    const file = e.target.files[0]
    // Cleared so choosing the same file again still fires a change.
    e.target.value = ''
    if (!file) return
    setPasted('')
    try {
      read(await file.text())
    } catch (err) {
      setReport(null)
      setError(`Could not open the file: ${err.message}`)
    }
  }

  const skipped = report ? Object.entries(report.skipped) : []

  return (
    <div className="bulk-entry">
      <p className="by-hour-description">
        For GoDaddy's <strong>Interactive Transactions Report</strong> (.csv). Choose the
        downloaded file, or paste its contents. Only completed transactions are counted.
      </p>
      <input type="file" accept=".csv,text/csv" aria-label="GoDaddy report file" onChange={handleFile} />
      <textarea
        placeholder="...or paste the report here"
        value={pasted}
        onChange={(e) => { setPasted(e.target.value); setReport(null); setError('') }}
        rows={6}
      />
      {pasted.trim() && !report && <button onClick={() => read(pasted)}>Read Report</button>}

      {error && <p className="unmatched-warning" role="alert">{error}</p>}

      {report && (
        <>
          <div>
            <p><strong>Tips in report:</strong> ${report.totalTips.toFixed(2)}</p>
            <p>{report.completed} completed transactions, {report.withTips} with tips</p>
            {skipped.length > 0 && (
              <p>Not counted: {skipped.map(([status, count]) => `${count} ${status}`).join(', ')}</p>
            )}
            {report.duplicates > 0 && <p>Repeated rows ignored: {report.duplicates}</p>}
            <ul>
              {report.days.map(({ day, tips }) => <li key={day}>{day}: ${tips.toFixed(2)}</li>)}
            </ul>
          </div>
          <button onClick={() => onCalculate(report.text)}>Calculate Tips</button>
        </>
      )}
    </div>
  )
}

export default GoDaddyReportImport
