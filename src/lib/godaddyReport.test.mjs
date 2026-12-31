// Run with:  node src/lib/godaddyReport.test.mjs [path/to/real-report.csv]
import { readFileSync } from 'node:fs'
import { convertGoDaddyReport } from './godaddyReport.js'

let pass = 0, fail = 0
const eq = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${label}${ok ? '' : `\n          got  ${JSON.stringify(got)}\n          want ${JSON.stringify(want)}`}`)
  ok ? pass++ : fail++
}
const fails = (label, text, pattern) => {
  let message = ''
  try { convertGoDaddyReport(text) } catch (err) { message = err.message }
  eq(label, pattern.test(message), true)
}

const header = 'Transaction date,Transaction ID,Transaction status,Card holder name,Payment description type,Tip amount,Total amount'
const sample = [
  header,
  '"Dec 14, 2026, 12:05 AM",a1,Completed,"DOE, JANE",Visa,0.10,5.75',
  '"Dec 13, 2026, 8:59 PM",a2,Completed,,Visa,0.20,8.00',
  '"Dec 13, 2026, 4:59 PM",a3,Declined,TEST PERSON,Visa,0.68,4.47',
  '"Dec 13, 2026, 4:55 PM",a4,Completed,,Cash,0.00,3.25',
  '"Dec 13, 2026, 8:59 PM",a2,Completed,,Visa,0.20,8.00',
].join('\r\n')

const r = convertGoDaddyReport('\uFEFF' + sample)
eq('converted rows', r.text.split('\n'), [
  'Date\tTime\tTip', '12/14/2026\t12:05 AM\t0.10', '12/13/2026\t8:59 PM\t0.20', '12/13/2026\t4:55 PM\t0.00',
])
eq('total leaves out the declined tip and the repeat', r.totalTips, 0.3)
eq('counts', [r.completed, r.withTips, r.duplicates, r.skipped], [3, 2, 1, { Declined: 1 }])
eq('days', r.days, [{ day: '2026-12-13', tips: 0.2 }, { day: '2026-12-14', tips: 0.1 }])
eq('no names carried over', /DOE|PERSON/.test(r.text), false)

const tabbed = [header.replaceAll(',', '\t'), 'Dec 13, 2026, 8:59\u202FPM\ta2\tCompleted\t\tVisa\t$1,000.50\t$1,008.00'].join('\n')
eq('copied out of Excel', convertGoDaddyReport(tabbed).totalTips, 1000.5)

fails('wrong file', 'Name,Amount\nx,1', /Missing column/)
fails('empty', '  ', /Choose the report/)
fails('unreadable date', `${header}\nsoon,b1,Completed,,Visa,1.00,2.00`, /date.*b1/)
fails('blank tip', `${header}\n"Dec 13, 2026, 8:59 PM",b2,Completed,,Visa,,2.00`, /tip amount.*b2/)

if (process.argv[2]) {
  const { text, ...summary } = convertGoDaddyReport(readFileSync(process.argv[2], 'utf8'))
  console.log(summary)
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
