/** Cartoon rock / paper / scissors hands as inline SVG (upright, 120x150). No emoji, no assets to load. */
const INK = '#1a2238';

export function handSVG(kind, { skin = '#f3b27c', shade = '#d98f57', cuff = '#e0382b', cuffTrim = '#ffcc33' } = {}) {
  const st = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
  const finger = (x, y, w, h, rot = 0, ox = 0, oy = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="${skin}" ${st} transform="rotate(${rot} ${ox} ${oy})"/>`;
  const cuffSvg = `<rect x="26" y="116" width="68" height="32" rx="7" fill="${cuff}" ${st}/><rect x="26" y="124" width="68" height="7" fill="${cuffTrim}"/><rect x="26" y="116" width="68" height="32" rx="7" fill="none" ${st}/>`;
  let body = '';
  if (kind === 'rock') {
    body = `
      <rect x="24" y="44" width="72" height="80" rx="26" fill="${skin}" ${st}/>
      ${[0, 1, 2, 3].map((i) => `<path d="M${33 + i * 16} 50 v22" stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"/>`).join('')}
      <path d="M30 78 q30 14 60 0" stroke="${shade}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <ellipse cx="58" cy="94" rx="30" ry="14" fill="${skin}" ${st} transform="rotate(-8 58 94)"/>
      <path d="M40 94 q18 6 36 0" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  } else if (kind === 'paper') {
    body = `
      ${finger(26, 14, 17, 62, -6, 34, 76)}${finger(44, 4, 17, 70, -2, 52, 76)}${finger(62, 6, 17, 68, 2, 70, 76)}${finger(80, 20, 16, 56, 8, 88, 76)}
      <rect x="26" y="60" width="70" height="66" rx="22" fill="${skin}" ${st}/>
      <ellipse cx="20" cy="86" rx="12" ry="28" fill="${skin}" ${st} transform="rotate(-38 20 86)"/>
      <path d="M44 100 q16 12 34 0" stroke="${shade}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  } else {
    body = `
      ${finger(32, 6, 18, 78, -14, 41, 84)}${finger(66, 6, 18, 78, 14, 75, 84)}
      <rect x="26" y="66" width="70" height="60" rx="22" fill="${skin}" ${st}/>
      <circle cx="68" cy="82" r="11" fill="${skin}" ${st}/><circle cx="85" cy="86" r="10" fill="${skin}" ${st}/>
      <ellipse cx="44" cy="100" rx="24" ry="12" fill="${skin}" ${st} transform="rotate(8 44 100)"/>`;
  }
  return `<svg class="hand-svg" viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}${cuffSvg}</svg>`;
}

export const ME_STYLE = { skin: '#f3b27c', shade: '#d98f57', cuff: '#2c3e8f', cuffTrim: '#ffcc33' };       // biker: blue jacket sleeve
export const RANGER_STYLE = { skin: '#d99a68', shade: '#b97a4c', cuff: '#a8955f', cuffTrim: '#ffffff' };   // ranger: khaki sleeve

/** The ranger's face as a badge portrait (cap, moustache, grin) for the "Try your luck?" entry button. */
export function rangerFaceSVG() {
  return `<svg class="ranger-face" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="22" y="38" width="56" height="52" rx="8" fill="#c98b62" stroke="${INK}" stroke-width="4"/>
    <rect x="14" y="14" width="72" height="30" rx="9" fill="#bda56c" stroke="${INK}" stroke-width="4"/>
    <rect x="12" y="38" width="76" height="9" rx="4" fill="#7a6640" stroke="${INK}" stroke-width="4"/>
    <rect x="42" y="20" width="16" height="12" rx="3" fill="#ffd24d" stroke="${INK}" stroke-width="2.5"/>
    <rect x="30" y="52" width="16" height="11" rx="4" fill="#fff" stroke="${INK}" stroke-width="3"/><rect x="54" y="52" width="16" height="11" rx="4" fill="#fff" stroke="${INK}" stroke-width="3"/>
    <circle cx="41" cy="58" r="3.6" fill="${INK}"/><circle cx="65" cy="58" r="3.6" fill="${INK}"/>
    <path d="M28 49 L45 53 M72 49 L55 53" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M50 68 C40 62 26 64 20 72 C30 79 42 78 50 74 C58 78 70 79 80 72 C74 64 60 62 50 68Z" fill="#2b1d12" stroke="${INK}" stroke-width="2"/>
    <path d="M36 82 Q50 90 64 82 Q50 86 36 82Z" fill="#7a3324" stroke="${INK}" stroke-width="3"/>
  </svg>`;
}
