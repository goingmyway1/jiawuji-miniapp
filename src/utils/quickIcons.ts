import { toSvgDataUri } from './svgIcons'

function lineIcon(color: string, path: string) {
  return toSvgDataUri(`<path d="${path}" stroke="${color}" stroke-width="1.8"
    stroke-linejoin="round" stroke-linecap="round"/>`)
}

export const quickIcons = {
  add: lineIcon('#226042', 'M4 7l8-4 8 4v11l-8 4-8-4z M4 7l8 4 8-4M12 11v11M8 5l8 4'),
  use: lineIcon('#b46818', 'M12 3Q5 12 5 15a7 7 0 0 0 14 0Q19 12 12 3ZM9 15h6'),
  inbound: lineIcon('#48749a', 'M4 12v8h16v-8M12 3v12m-5-5 5 5 5-5'),
  restock: lineIcon('#b35934', 'M2 4h3l3 12h11l3-9H6M10 20h.1M18 20h.1')
}
