// macOS: node scripts/render-invite.mjs
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
const dir = mkdtempSync(join(tmpdir(), 'invite-'))
try {
  const { guigui } = await vite.ssrLoadModule('/src/utils/guigui.ts')
  const cat = ['body','tail','head','eyes','box','paws','heart'].map(key =>
    decodeURIComponent(guigui[key].split(',')[1]).replace(/^<svg[^>]*>|<\/svg>$/g, '')).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="480" fill="none">
    <path fill="#e1f3ec" d="M0 0h600v480H0z"/>
    <circle fill="#fff4cf" cx="300" cy="300" r="233"/>
    <path fill="#fbf7ee" d="M0 345Q300 285 600 345V480H0Z"/>
    <ellipse cx="300" cy="344" rx="143" ry="14" fill="#eae4d5"/>
    <path fill="#f0b054" d="M92 167q0 26 22 26-22 0-22 26 0-26-22-26 22 0 22-26M483 255q0 18 16 18-16 0-16 18 0-18-16-18 16 0 16-18"/>
    <g transform="translate(140 37)">${cat}</g>
    <text x="300" y="415" text-anchor="middle" font-family="PingFang SC" font-size="38" font-weight="600" fill="#226042">一起打理我们的小家</text>
  </svg>`
  const source = join(dir, 'invite.svg')
  writeFileSync(source, svg)
  execFileSync('sips', ['-s', 'format', 'png', source, '--out', 'src/static/brand/invite.png'])
} finally {
  await vite.close()
  rmSync(dir, { recursive: true })
}
