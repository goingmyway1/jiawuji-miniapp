import { toSvgDataUri } from './svgIcons'

// 各层共用同一画布，转轴对应尾根、脖子和爪子的位置。
function layer(body: string) {
  return toSvgDataUri(`<g stroke="#54210e" stroke-width="4.5" stroke-linejoin="round"
    stroke-linecap="round" fill="#ffeed8">${body}</g>`, '0 0 320 320')
}

export const guigui = {
  tail: layer(`
    <path fill="#fa913b" d="M217 241Q231 140 271 145C294 147 294 176 272 187Q251 202 244 242Z"/>
    <path fill="#ffe2bf" stroke="none" d="M243 167Q255 165 269 187L261 194Q251 179 237 178Z
      M232 193Q244 195 253 205L249 214Q241 206 229 205Z"/>`),
  body: layer(`
    <path fill="#183f2f" d="M57 229L78 202H242L264 229Z"/>
    <path d="M81 242Q79 165 157 166Q227 163 224 241Z"/>`),
  head: layer(`
    <path fill="#729948" d="M142 77Q145 39 120 45C87 50 86 16 118 21Q136 23 139 40
      Q140 10 170 8C194 5 175 51 145 44Q147 59 149 76Z"/>
    <path d="M58 123C43 45 70 40 126 70L137 66Q144 54 149 61L164 59
      C207 2 241 35 232 98C274 173 222 202 154 208C74 219 28 189 58 123Z"/>
    <path fill="#fb983f" stroke="none" d="M162 62L165 61C207 7 238 36 230 99L239 118Q181 139 158 87Z"/>
    <path fill="#ffa67f" stroke="none" d="M68 106Q62 57 96 82Z M189 66Q218 37 217 85Z"/>
    <path d="M174 69L168 83M191 74L184 90" stroke="#cc6025" stroke-width="9"/>
    <g fill="#ffb592" stroke="none">
      <ellipse cx="93" cy="174" rx="16" ry="12" transform="rotate(-18 93 174)"/>
      <ellipse cx="214" cy="152" rx="16" ry="12" transform="rotate(-18 214 152)"/>
    </g>
    <path d="M85 177l4-6m3 6 4-6m3 5 4-6M206 155l4-6m3 6 4-6m3 5 4-6" stroke="#fa7948" stroke-width="2"/>
    <path d="M149 146L157 144L154 150Z" fill="#54210e"/>
    <path d="M138 157Q146 168 154 150Q166 163 171 149" fill="none"/>`),
  eyes: layer(`
    <g fill="#54210e" stroke="none" transform="rotate(-11 151 141)">
      <ellipse cx="110" cy="141" rx="13" ry="17"/><ellipse cx="193" cy="141" rx="13" ry="17"/>
      <g fill="white"><ellipse cx="107" cy="134" rx="3.6" ry="5"/><ellipse cx="190" cy="134" rx="3.6" ry="5"/></g>
    </g>`),
  smile: layer('<path d="M99 152Q108 139 121 148M180 136Q189 123 202 132" fill="none" stroke-width="5"/>'),
  box: layer(`
    <path d="M60 229L70 293Q72 312 92 312H230Q248 312 250 293L260 229Z" fill="#317653"/>
    <path d="M63 238H257" stroke="#22513c" stroke-width="6"/>
    <path d="M76 203Q67 200 62 210L55 222Q51 236 66 236H253Q270 235 263 221L253 206Q249 201 242 203L250 224H70Z" fill="#408761" stroke-width="3.5"/>
    <path d="M122 267L155 241Q159 238 164 242L176 252V246H185V260L194 267Q199 276 186 275V297H132V275Q117 276 122 267" fill="#fff0d9" stroke="none"/>
    <path d="M159 288C124 266 152 256 159 270C168 256 194 266 159 288" fill="#317653" stroke="none"/>`),
  paws: layer(`
    <path d="M91 222C96 192 136 192 139 220Q140 236 114 236Q89 236 91 222Z
      M161 222C164 191 205 192 210 221Q211 236 186 236Q160 236 161 222Z" stroke-width="3.5"/>
    <path d="M105 224v9M120 224v10M175 224v9M191 224v10" stroke="#83401d" stroke-width="3"/>`),
  heart: layer('<path d="M264 94C188 49 246 18 264 48C286 14 337 53 264 94Z" fill="#ff805a" stroke-width="5"/>')
}

export const propsArt = {
  cart: layer(`
    <path fill="#4b9673" d="M55 221h212l-16 58H72Z"/>
    <path d="M61 226l-10-27H31M72 279h181" fill="none" stroke-width="8"/>
    <path d="M85 252h155M99 239l4 26m26-26 2 26m29-26v26m32-26-2 26m32-26-4 26" stroke="#d8f2dc" stroke-width="6"/>
    <circle cx="95" cy="298" r="13"/><circle cx="228" cy="298" r="13"/>`),
  bag: layer(`
    <path fill="#eb9956" d="M64 220h194l9 90H55Z"/>
    <path d="M123 246c0 54 74 54 74 0" fill="none" stroke="#fff4cb" stroke-width="10"/>
    <path d="M78 242v47m164-47v47" stroke="#be6c3e"/>`),
  search: layer(`
    <path d="M234 158l41 43" stroke-width="23"/><path d="M234 158l41 43" stroke="#ee9951" stroke-width="14"/>
    <circle cx="198" cy="132" r="44" fill="#a6e3f6" fill-opacity=".25" stroke-width="12"/>
    <path d="M171 121q6-14 20-17" stroke="#fff" stroke-width="6" fill="none"/>`),
  clock: layer(`
    <path d="M214 287l-10 16m66-16 10 16" stroke-width="11"/>
    <circle cx="211" cy="224" r="16" fill="#ffac4f"/><circle cx="272" cy="224" r="16" fill="#ffac4f"/>
    <circle cx="242" cy="259" r="43" fill="#ffb465"/><circle cx="242" cy="259" r="34"/>
    <path d="M242 237v22l16 9" stroke-width="7" fill="none"/>`)
}
