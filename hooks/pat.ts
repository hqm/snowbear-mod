/**
 * A pat on the head: click his drawing and he likes it. His eyes close, he
 * smiles and blushes, a hand pats his head and two hearts rise.
 */

const HEART = (x: number, y: number, s: number, delay: number): string =>
  `<g class="heart" style="animation-delay:${delay}s"><path transform="translate(${x} ${y}) scale(${s})" d="M 8,16 C 8,16 0,10 0,5 C 0,0 7,-1 8,4 C 9,-1 16,0 16,5 C 16,10 8,16 8,16 Z" fill="#f472b6" stroke="#111827" stroke-width="${(2.5 / s).toFixed(2)}" stroke-linejoin="round"/></g>`

const STYLE = `<style>
.pat{animation:pat .42s ease-in-out 4}
@keyframes pat{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
.heart{opacity:0;animation:rise 1.6s ease-out forwards}
@keyframes rise{0%{opacity:0;transform:translateY(14px)}40%{opacity:1}100%{opacity:1;transform:translateY(0)}}
.happy{transform-origin:300px 295px;animation:snug .84s ease-in-out 2}
@keyframes snug{0%,100%{transform:scale(1,1)}50%{transform:scale(1.03,.97)}}
@media (prefers-reduced-motion:reduce){.pat,.happy{animation:none}.heart{animation:none;opacity:1}}
</style>`

/** A hand, laid flat on the top of his head, coming in from the upper right. */
const HAND = `<g class="pat">
<path d="M 432,24 L 380,62 L 396,82 L 446,46 Z" fill="#60a5fa" stroke="#111827" stroke-width="5" stroke-linejoin="round"/>
<path d="M 388,66 C 372,64 340,66 314,70 C 298,72 286,76 284,82 C 282,88 290,90 300,90 C 296,94 300,98 310,97 C 330,96 362,92 384,88 C 398,86 400,68 388,66 Z" fill="#fcd9b8" stroke="#111827" stroke-width="5" stroke-linejoin="round"/>
<path d="M 300,90 C 316,88 330,87 344,86 M 306,80 C 320,78 334,77 348,76" fill="none" stroke="#d6a27c" stroke-width="3" stroke-linecap="round"/>
<path d="M 352,66 C 346,56 334,54 330,60 C 328,64 336,68 344,70" fill="#fcd9b8" stroke="#111827" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
</g>`

/** The bear, any hat already on, made happy: eyes closed, a smile, blush, and the pat. */
export function patted(bear: string): string {
  const happy = bear
    .replace(/<g class="eyes">[\s\S]*?<\/g>/, '<path d="M 267,152 Q 276,142 285,152 M 315,152 Q 324,142 333,152" fill="none" stroke="#111827" stroke-width="4.5" stroke-linecap="round"/>')
    .replace('M 286,179 Q 300,178 314,179', 'M 287,177 Q 300,188 313,177')
    .replace(/viewBox="180 (\d+) 240 (\d+)" width="240" height="(\d+)"/, (_m, top: string, h: string) => {
      const y = Math.min(Number(top), 14)
      const height = 300 - y

      return `viewBox="180 ${y} 270 ${height}" width="270" height="${height}"`
    })
  const open = happy.indexOf('>') + 1
  const close = happy.lastIndexOf('</svg>')
  const blush =
    '<ellipse cx="258" cy="168" rx="11" ry="6" fill="#fda4af" opacity="0.75"/><ellipse cx="342" cy="168" rx="11" ry="6" fill="#fda4af" opacity="0.75"/>'

  return `${happy.slice(0, open)}${STYLE}<g class="happy">${happy.slice(open, close)}${blush}</g>${HAND}${HEART(214, 40, 1.4, 0.3)}${HEART(400, 104, 1.1, 0.8)}</svg>`
}

/** What he says when patted. */
export const PATTED = [
  'Snowbear accepts the pat.',
  'Snowbear did not ask for that. Snowbear is not complaining.',
  'Pat received. Morale has improved.',
  'Snowbear allows it. Once more is also allowed.',
  'Snowbear will remember this kindness.',
  // From the self-serve app's Snowbear.
  'Good pat. Snowbear will allow another.',
  'Snowbear has been patted. Morale is adequate.',
  'Pat received. Work continues.',
  'Snowbear is not a pet. Snowbear did not say stop.',
  'That was the correct ear.',
  'Thank you for the head pat.',
] as const
