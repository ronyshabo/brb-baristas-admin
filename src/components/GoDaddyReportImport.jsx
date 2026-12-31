import { useState } from 'react'
import { convertGoDaddyReport } from '../lib/godaddyReport'

// Reads GoDaddy's Interactive Transactions Report and runs the tip calculation on
// it. onClear drops the last results, so they can't be saved as this report's.
function GoDaddyReportImport({ onCalculate, onClear }) {
  const [text, setText] = useState('')
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')

  const changeText = (value) => {
    setText(value)
    setReport(null)
    setError('')
    onClear()
  }

  const calculate = (value) => {
    onClear()
    try {
      const converted = convertGoDaddyReport(value)
      setReport(converted)
      setError('')
      onCalculate(converted.text)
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
    try {
      const contents = await file.text()
      changeText(contents)
      calculate(contents)
    } catch (err) {
      changeText('')
      setError(`Could not open the file: ${err.message}`)
    }
  }

  const skipped = report ? Object.entries(report.skipped) : []

  return (
    <div className="bulk-entry">
      <p className="by-hour-description">
        For GoDaddy's <strong>Interactive Transactions Report</strong> (.csv). Choose the
        downloaded file and the tips are calculated right away, or paste its contents and
        click the button. Only completed transactions are counted. Each one is split evenly
        among whoever was clocked on at that minute.
      </p>
      <input type="file" accept=".csv,text/csv" aria-label="GoDaddy report file" onChange={handleFile} />
      <textarea
        placeholder="...or paste the report here"
        value={text}
        onChange={(e) => changeText(e.target.value)}
        rows={10}
      />
      <button onClick={() => calculate(text)}>Parse & Calculate Tips</button>

      {error && <p className="unmatched-warning" role="alert">{error}</p>}

      {report && (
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
      )}
    </div>
  )
}

export default GoDaddyReportImport
