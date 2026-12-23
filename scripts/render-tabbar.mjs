// macOS: node scripts/render-tabbar.mjs
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const drawings = {
  home: `<path d="M5 14L16 5l11 9v11q0 2-2 2H7q-2 0-2-2Z"/>
    <path stroke="none" fill="accent" d="M16 23C5 16 13 12 16 16C19 12 27 16 16 23Z"/>`,
  items: `<rect x="5" y="10" width="22" height="17" rx="4"/>
    <rect x="3" y="6" width="26" height="7" rx="2.5"/>
    <path d="M13 18h6" stroke="accent" stroke-width="3"/>`,
  restock: `<path d="M4 12h24l-3 13q-.5 2-3 2H10q-2.5 0-3-2Z"/>
    <path d="M9 12l4-7m10 7-4-7" fill="none"/>
    <path d="M13 17v5m6-5v5" stroke="accent"/>`,
  locations: `<path d="M16 28Q6 20 6 13a10 10 0 1 1 20 0q0 7-10 15Z"/>
    <circle cx="16" cy="13" r="4" stroke="accent" fill="pin"/>`,
  family: `<circle cx="22" cy="11" r="4.5"/><path d="M18 19q10-4 11 6h-8"/>
    <circle cx="12" cy="10" r="5.5"/><path d="M3 26a9 8 0 0 1 18 0Z"/>
    <path d="M10 22h4" stroke="accent"/>`
}
const dir = mkdtempSync(join(tmpdir(), 'jiawu-icons-'))
try {
  for (const [name, body] of Object.entries(drawings)) {
    for (const active of [false, true]) {
      const stroke = active ? '#226042' : '#79766b'
      const fill = active ? '#32815c' : '#ffffff'
      const icon = body.replaceAll('accent', active ? '#fff1cf' : stroke).replace('pin', active ? '#fff1cf' : fill)
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="81" height="81" viewBox="0 0 32 32">
        <g stroke="${stroke}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" fill="${fill}">${icon}</g></svg>`
      const source = join(dir, name + '.svg')
      writeFileSync(source, svg)
      execFileSync('sips', ['-s', 'format', 'png', source, '--out', `src/static/tabbar/${name}${active ? '-active' : ''}.png`])
    }
  }
} finally {
  rmSync(dir, { recursive: true })
}
