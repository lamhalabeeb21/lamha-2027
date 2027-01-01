import type { ReactNode } from 'react'

const Rose = ({ x, y, r, c, d }: { x: number; y: number; r: number; c: string; d: string }) => (
  <g transform={`translate(${x} ${y}) scale(${r / 20})`}>
    {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx="0" cy="-11" rx="11" ry="12" fill={c} transform={`rotate(${a})`} />)}
    {[36, 108, 180, 252, 324].map(a => <path key={a} d="M-8-6Q0-17 8-6Q0-10-8-6Z" fill={d} opacity=".5" transform={`rotate(${a})`} />)}
    <circle r="8" fill={d} /><path d="M-4 1a4 4 0 1 1 5 4M-1 0a2 2 0 1 1 2 2" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" />
  </g>
)
const Sprig = ({ d, x, y, rot = 0, s = 1 }: { d: string; x: number; y: number; rot?: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} fill={d}>
    <path d="M0 0Q4-40 0-82" fill="none" stroke={d} strokeWidth="2.4" strokeLinecap="round" />
    {[-14, -28, -42, -56, -70].map((v, i) => <g key={v}><path d={`M1 ${v}q${16 - i * 2}-${14 - i} ${22 - i * 2}-${4 - i}q-8 11-${22 - i * 2} ${4 - i}Z`} /><path d={`M1 ${v - 5}q-${16 - i * 2}-${14 - i}-${22 - i * 2}-${4 - i}q8 11 ${22 - i * 2} ${4 - i}Z`} /></g>)}
  </g>
)

export type Phase = 'dawn' | 'day' | 'golden' | 'night'
export const phaseOf = (h: number): Phase => h < 5 ? 'night' : h < 8 ? 'dawn' : h < 16 ? 'day' : h < 19 ? 'golden' : 'night'
const SKY: Record<Phase, string[]> = { // top, bottom, orb, far hill, mid hill, near hill
  dawn: ['#A9B8D0', '#F8D3BF', '#FFF0D2', '#C3AEBB', '#9B8F9D', '#66705F'],
  day: ['#9CC3D6', '#F4EBD3', '#FFF8DE', '#B9CDBF', '#8FAE8B', '#5F8060'],
  golden: ['#D79A84', '#FBDDA0', '#FFF1C4', '#CF9A80', '#9E6B5B', '#5E4B40'],
  night: ['#1D2947', '#5A5878', '#F8EFD6', '#4B4C6C', '#343A58', '#212A40'],
}
/** The homepage window: its sky follows the real time of day. */
export function Window({ hour }: { hour: number }) {
  const ph = phaseOf(hour), [top, bot, orb, a, b, c] = SKY[ph]
  const t = ph === 'night' ? ((hour + 24 - 19) % 24) / 10 : (hour - 5) / 14
  const ox = 90 + t * 240, oy = 200 - Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * 105
  const arch = 'M60 404V196a150 150 0 0 1 300 0V404Z'
  return (
    <svg viewBox="0 0 420 470" role="img" aria-label={`An arched window with flowers and books on the sill, ${ph === 'night' ? 'at night' : ph === 'dawn' ? 'at dawn' : ph === 'golden' ? 'in golden evening light' : 'in daylight'}`}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor={top} /><stop offset=".8" stopColor={bot} /></linearGradient>
        <linearGradient id="cur" x1="0" x2="1"><stop stopColor="#FFF9EC" /><stop offset="1" stopColor="#EAD8C2" /></linearGradient>
        <clipPath id="pane"><path d={arch} /></clipPath>
      </defs>
      <path d="M38 410V196a172 172 0 0 1 344 0V410Z" fill="#00000014" transform="translate(9 10)" />
      <path d="M38 410V196a172 172 0 0 1 344 0V410Z" fill="#FFFAF0" />
      <path d="M50 408V196a160 160 0 0 1 320 0V408Z" fill="#E6D5BD" />
      <path d={arch} fill="url(#sky)" />
      <g clipPath="url(#pane)">
        <circle cx={ox} cy={oy} r="48" fill={orb} opacity=".22" /><circle cx={ox} cy={oy} r="28" fill={orb} />
        {ph === 'night' && <><circle cx={ox + 11} cy={oy - 6} r="24" fill={top} />{[[110, 120], [170, 84], [250, 110], [310, 170], [140, 190], [280, 220], [215, 160], [98, 240]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.6 : 2.6} fill="#F8EFD6" />)}</>}
        {ph !== 'night' && <g fill="#FFFDF5" opacity=".75"><path d="M84 168q10-20 30-12q16-20 36 0q24-4 26 12Z" /><path d="M248 128q8-15 24-9q12-15 28 0q18-3 20 9Z" /></g>}
        <path d="M40 300Q110 232 180 282T330 262T400 290V420H40Z" fill={a} />
        <path d="M40 338Q130 282 220 330T400 312V420H40Z" fill={b} />
        <path d="M40 376Q150 330 250 368T400 356V420H40Z" fill={c} />
        {[92, 112, 300, 322, 338].map((x, i) => <path key={x} d={`M${x} ${358 - i % 2 * 8}q-9 24 0 44q9-20 0-44Z`} fill={c} stroke={b} strokeWidth=".8" />)}
      </g>
      <path d="M210 46V404M60 196H360M60 300H360M210 196L104 90M210 196L316 90" stroke="#FFFAF0" strokeWidth="7" fill="none" />
      <path d="M210 196m-34 0a34 34 0 0 1 68 0" stroke="#FFFAF0" strokeWidth="6" fill="none" />
      <path d="M28 92Q66 72 104 62Q112 170 78 262Q58 330 66 408H22Z" fill="url(#cur)" /><path d="M48 92Q54 220 38 400M76 76Q82 190 56 300" stroke="#D8C2A6" strokeWidth="2" fill="none" />
      <path d="M392 92Q354 72 316 62Q308 170 342 262Q362 330 354 408H398Z" fill="#EFDFCA" /><path d="M372 92Q366 220 382 400M344 76Q338 190 364 300" stroke="#D2BA9C" strokeWidth="2" fill="none" />
      <path d="M12 404H408V424H12Z" fill="#FFFAF0" /><path d="M12 424H408L398 438H22Z" fill="#DCC7AB" />
      {/* books */}
      <g><path d="M70 384H182V404H70Z" fill="#7A2536" /><path d="M178 387H182V401H178Z" fill="#F6ECD8" /><path d="M82 384V404M90 384V404" stroke="#D5A96A" strokeWidth="2" />
        <path d="M80 366H174V384H80Z" fill="#8FA6BD" /><path d="M98 372H150" stroke="#F6ECD8" strokeWidth="2" /><path d="M76 351H164V366H76Z" fill="#6F7B52" /><path d="M150 351V366M144 351V366" stroke="#E9DDBE" strokeWidth="2" /></g>
      <g transform="translate(120 329)"><path d="M-18 0H18Q17 20 5 22H-5Q-17 20-18 0Z" fill="#FFFAF0" /><path d="M6 0H18Q17 20 5 22Q10 14 6 0Z" fill="#E7D6C0" /><path d="M17 4q12 0 8 9q-3 5-11 4" fill="none" stroke="#FFFAF0" strokeWidth="3.4" /><path d="M-5-7q-5-7 1-13M5-7q-5-7 1-13" stroke="#FFFAF0" strokeWidth="2" fill="none" opacity=".8" strokeLinecap="round" /></g>
      {/* vase */}
      <Sprig d="#66764F" x={290} y={338} rot={-34} s={1.15} /><Sprig d="#7F8E66" x={300} y={338} rot={38} s={1.1} /><Sprig d="#56683F" x={296} y={330} rot={4} s={1.35} />
      <Rose x={262} y={282} r={23} c="#D98F8D" d="#A8434F" /><Rose x={330} y={286} r={21} c="#F0C4A8" d="#CC7B5C" /><Rose x={297} y={258} r={27} c="#A83A4B" d="#6D1B2C" /><Rose x={300} y={307} r={22} c="#F6E2D2" d="#DBA892" />
      <path d="M276 330H320Q316 346 326 362Q338 388 318 404H278Q258 388 270 362Q280 346 276 330Z" fill="#8FA6BD" /><path d="M304 330H320Q316 346 326 362Q338 388 318 404H304Q318 380 308 360Q302 346 304 330Z" fill="#6D869F" /><path d="M268 368Q298 376 329 368" stroke="#F6ECD8" strokeWidth="2.5" fill="none" />
      <path d="M226 400q8-8 16-1q-7 6-16 1Z" fill="#D98F8D" /><path d="M350 399q7-6 13 0q-6 5-13 0Z" fill="#A83A4B" />
    </svg>
  )
}

const petals = (n: number, d: string, fill: string, extra = {}) => Array.from({ length: n }, (_, i) => <path key={i} d={d} fill={fill} transform={`rotate(${i * 360 / n})`} {...extra} />)
export const STICKERS: Record<string, [string, ReactNode]> = {
  flower: ['Pressed flower', <g><path d="M50 50Q56 74 46 97" stroke="#6B7A52" strokeWidth="2.5" fill="none" /><path d="M51 76q14-12 22-5q-8 11-22 5ZM50 84q-14-9-20-2q8 9 20 2Z" fill="#7F8E66" /><g transform="translate(50 38)">{petals(8, 'M0 0Q-11-17 0-34Q11-17 0 0Z', '#C98291')}{petals(8, 'M0-6V-28', 'none', { stroke: '#9C4D60', strokeWidth: 1 })}<circle r="7" fill="#C99A3F" /></g></g>],
  bow: ['Ribbon', <g fill="#A83A4B"><path d="M44 46L28 92L40 86L48 95L52 50Z" fill="#8A2A3B" /><path d="M56 46L72 92L60 86L52 95L48 50Z" /><path d="M50 42Q20 10 8 26Q2 48 14 58Q30 62 50 46Z" /><path d="M50 42Q80 10 92 26Q98 48 86 58Q70 62 50 46Z" /><path d="M48 44Q26 34 14 34M52 44Q74 34 86 34" stroke="#701D2D" strokeWidth="2" fill="none" /><rect x="41" y="34" width="18" height="20" rx="7" fill="#8A2A3B" /></g>],
  seal: ['Wax seal', <g><path d="M50 5Q62 3 70 12Q84 13 87 27Q98 36 94 50Q98 66 85 73Q81 88 66 88Q55 98 43 93Q28 95 21 82Q7 76 9 61Q1 48 10 36Q11 20 26 17Q36 5 50 5Z" fill="#8A2233" /><circle cx="50" cy="50" r="31" fill="#741A2A" /><path d="M22 41A30 30 0 0 1 60 21" stroke="#B9505F" strokeWidth="3" fill="none" strokeLinecap="round" /><text x="51" y="66" textAnchor="middle" fontSize="44" fontFamily="var(--serif)" fontStyle="italic" fill="#D98F8D">L</text></g>],
  stamp: ['Postage stamp', <g><path d="M14 6H86V94H14Z" fill="#FFFAF0" stroke="#FFFAF0" strokeWidth="6" strokeDasharray="6 4" strokeLinecap="round" /><path d="M20 12H80V88H20Z" fill="#8FA6BD" /><path d="M20 66Q40 50 56 64T80 60V88H20Z" fill="#33465F" /><circle cx="62" cy="34" r="10" fill="#FBE8BE" /><text x="25" y="28" fontSize="13" fontFamily="var(--serif)" fill="#FFFAF0">2027</text></g>],
  butterfly: ['Butterfly', <g><path d="M49 48Q30 10 12 20Q4 42 46 54Z" fill="#D0875F" /><path d="M51 48Q70 10 88 20Q96 42 54 54Z" fill="#C4774F" /><path d="M47 54Q16 56 24 80Q40 88 49 60Z" fill="#E7B48F" /><path d="M53 54Q84 56 76 80Q60 88 51 60Z" fill="#DDA27A" /><g fill="#FFF3DF"><circle cx="22" cy="28" r="4" /><circle cx="78" cy="28" r="4" /><circle cx="33" cy="72" r="3" /><circle cx="67" cy="72" r="3" /></g><path d="M50 40V72M50 40Q44 28 38 26M50 40Q56 28 62 26" stroke="#3B2A25" strokeWidth="3" fill="none" strokeLinecap="round" /></g>],
  moon: ['Crescent', <g><path d="M62 8A44 44 0 1 0 92 66A36 36 0 1 1 62 8Z" fill="#D2A84E" /><path d="M58 15A38 38 0 0 0 20 62" stroke="#F3DDA4" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M72 26l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" fill="#D2A84E" /></g>],
  sprig: ['Olive sprig', <g><Sprig d="#6F7B52" x={46} y={96} rot={10} s={1.1} /><circle cx="64" cy="52" r="5" fill="#4C3A4A" /><circle cx="38" cy="36" r="5" fill="#4C3A4A" /></g>],
  cup: ['Teacup', <g><ellipse cx="46" cy="84" rx="40" ry="8" fill="#DDBFAF" /><path d="M14 42H78Q76 82 54 82H38Q16 82 14 42Z" fill="#F6E2D2" /><path d="M60 42H78Q76 82 54 82Q66 66 60 42Z" fill="#E3C4B2" /><path d="M77 48q20 0 14 17q-5 9-20 7" stroke="#E3C4B2" strokeWidth="5" fill="none" /><ellipse cx="46" cy="42" rx="32" ry="6" fill="#8A4A2E" /><path d="M36 30q-7-9 1-18M52 30q-7-9 1-18" stroke="#B79A86" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M30 58q6-8 12 0q6-8 12 0q-6 12-12 13q-6-1-12-13Z" fill="#A8434F" /></g>],
  tape: ['Washi tape', <g><path d="M2 36L6 40L2 44L6 48L2 52L6 56L2 60L6 64H95L98 60L94 56L98 52L94 48L98 44L94 40L98 36Z" fill="#D9A9AE" opacity=".85" /><path d="M14 36L6 50M34 36L18 64M54 36L38 64M74 36L58 64M94 36L78 64" stroke="#FFF6EE" strokeWidth="4" opacity=".7" /></g>],
  letter: ['Letter', <g><path d="M8 24H92V80H8Z" fill="#F3E3C8" /><path d="M8 80L40 50H60L92 80Z" fill="#E6CFA9" /><path d="M8 24L50 58L92 24Z" fill="#FBF1DD" stroke="#D9BE94" strokeWidth="1.5" /><circle cx="50" cy="55" r="9" fill="#8A2233" /></g>],
  star: ['Gold star', <g><path d="M50 6L62 37L95 39L69 60L78 92L50 74L22 92L31 60L5 39L38 37Z" fill="#D9A441" strokeLinejoin="round" stroke="#D9A441" strokeWidth="5" /><path d="M50 6V74L22 92L31 60L5 39L38 37Z" fill="#EBC06A" /></g>],
  key: ['Old key', <g fill="none" stroke="#9A7638" strokeWidth="6" strokeLinecap="round"><circle cx="28" cy="28" r="17" /><path d="M41 41L86 86M70 70L80 60M80 80L90 70" /><circle cx="28" cy="28" r="6" strokeWidth="3" /></g>],
}
export const StickerArt = ({ art }: { art: string }) => <svg viewBox="0 0 100 100" aria-hidden="true">{STICKERS[art]?.[1]}</svg>

// Illustrations that stand in until she pins up her own photographs.
export const PRINTS = [
  <svg key="a" viewBox="0 0 200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#E9B79B" d="M0 0H200V220H0Z" /><path fill="#F3D2AF" d="M0 70H200V220H0Z" /><circle cx="128" cy="92" r="30" fill="#FFF0CE" /><path d="M0 128H200V220H0Z" fill="#7E8FA0" /><path d="M104 134H152M96 144H160M108 154H148M100 166H156" stroke="#F8DFB9" strokeWidth="3.5" strokeLinecap="round" /><path d="M0 220V176Q50 152 96 186T200 196V220Z" fill="#4A3B40" /></svg>,
  <svg key="b" viewBox="0 0 200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#F4E8D0" d="M0 0H200V220H0Z" /><Sprig d="#6F7B52" x={100} y={214} rot={-20} s={1.6} /><Sprig d="#8D9B72" x={104} y={214} rot={24} s={1.5} /><path d="M100 216Q104 140 98 84" stroke="#56683F" strokeWidth="3" fill="none" /><Rose x={98} y={74} r={40} c="#B5616A" d="#7A2536" /><Rose x={58} y={120} r={20} c="#E0A99C" d="#B5616A" /></svg>,
  <svg key="c" viewBox="0 0 200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#33465F" d="M0 0H200V220H0Z" /><path d="M52 220V112a48 48 0 0 1 96 0V220Z" fill="#F0CF94" /><path d="M64 220V114a36 36 0 0 1 72 0V220Z" fill="#8FA6BD" /><path d="M106 98a20 20 0 1 0 14 30a16 16 0 1 1-14-30Z" fill="#FFF3D6" /><path d="M0 196H200V220H0Z" fill="#22324A" />{[[24, 40], [170, 60], [34, 120], [176, 130], [100, 28]].map(([x, y]) => <path key={x} d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z`} fill="#F0CF94" />)}</svg>,
]

/** Petals open as the day's tasks are finished. */
export function Bloom({ value }: { value: number }) {
  const n = 12, full = value * n
  return <svg viewBox="-110 -110 220 220" aria-hidden="true">
    {Array.from({ length: n }, (_, i) => {
      const a = Math.min(1, Math.max(0, full - i))
      return <g key={i} transform={`rotate(${i * 30})`}><path d="M0-44Q-27-74 0-106Q27-74 0-44Z" fill="var(--petal-off)" /><path className="petal" d="M0-44Q-27-74 0-106Q27-74 0-44Z" fill={i % 2 ? 'var(--accent)' : 'color-mix(in srgb,var(--accent) 62%,#F2C9B4)'} style={{ transform: `scale(${a})` }} /></g>
    })}
  </svg>
}
