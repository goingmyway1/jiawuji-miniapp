import { toSvgDataUri } from './svgIcons'

export function homeLight(hour: number) {
  if (hour < 6 || hour >= 20) return 'night'
  if (hour < 11) return 'morning'
  return hour < 17 ? 'day' : 'dusk'
}

function sky(body: string) {
  return toSvgDataUri(body, '0 0 750 560')
}

function sun(x: number, y: number, r: number) {
  return [1.65, 1.3, 1].map((scale, i) =>
    `<circle cx="${x}" cy="${y}" r="${r * scale}" fill="#fff6bc" opacity="${[.18, .33, 1][i]}"/>`).join('')
}

function sparks(points: number[][]) {
  return points.map(([x, y, r]) =>
    `<path transform="translate(${x} ${y}) scale(${r})" fill="#fffde5" d="M0-1Q0 0 .8 0Q0 0 0 1Q0 0-.8 0Q0 0 0-1"/>`).join('')
}

// 与首页背景图等宽缩放，夜间灯光对齐小屋窗格。
export const skies = {
  day: '',
  morning: sky(sun(492, 131, 39) + sparks([[423,235,13],[365,277,9],[710,195,10],[176,315,11],[479,308,7]])),
  dusk: sky(sun(467, 221, 54) + `<path stroke="#ac6450" stroke-width="3" stroke-linecap="round"
    d="M363 148q12-3 16 7 4-13 15-14m11-26q9-2 13 5 3-9 11-10"/>`),
  night: sky(sparks([[296,46,9],[374,186,12],[447,86,7],[531,171,10],[342,242,6],[568,42,8],[705,170,12],[425,224,6]]) +
    `<path d="M493 91a43 43 0 1 0 46 57 45 45 0 0 1-46-57" fill="#fff5c3"/>
    <g fill="#ffdf8a" stroke="#fff4c4" stroke-width="2">
    <path d="M570 250h23v27h-23zm-42 57h20v27h-20zm89 0h20v27h-20z"/>
    <path d="M581 250v27m-11-14h23m-55 44v27m-10-14h20m79-13v27m-10-14h20"/></g>`)
}
