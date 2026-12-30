// Le papier cadeau de chaque commerce : sa couleur, le motif de son métier, le nœud et la progression. Même dessin que l'application mobile.
import { useId } from 'react'

/** Un motif par métier. Même table dans contrats/marque.json. */
export const PAPIERS = { supermarché: 'vannerie', coiffure: 'tresses', restaurant: 'braise', pharmacie: 'vagues', boissons: 'cabosses', boutique: 'pagne', autre: 'boucles' }

const borner = (n, bas, haut) => Math.min(haut, Math.max(bas, n))
const enTsl = (hex) => {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const haut = Math.max(r, v, b), bas = Math.min(r, v, b), d = haut - bas, l = (haut + bas) / 2
  const teinte = !d ? 0 : haut === r ? ((v - b) / d) % 6 : haut === v ? (b - r) / d + 2 : (r - v) / d + 4
  return [(teinte * 60 + 360) % 360, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]
}
const enHex = ([t, s, l]) => `#${[0, 8, 4].map((n) => {
  const k = (n + t / 30) % 12
  return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
}).join('')}`
const meler = (a, b, part) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * part + parseInt(b.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, '0')).join('')}`

/** Trois tons tirés de la seule couleur choisie par le commerce. Même un jaune vif reste lisible. */
export function palette(couleur) {
  const [t, s, clarte] = enTsl(/^#[0-9a-f]{6}$/i.test(couleur) ? couleur : '#016146')
  const l = borner(clarte, 0.18, 0.42)
  const base = enHex([t, s, l]), clair = enHex([t, s && borner(s, 0.35, 0.7), 0.87])
  return { base, fonce: enHex([t, s, Math.min(l * 0.6, 0.2)]), clair, motif: meler(clair, base, 0.72) }
}
export const tons = (couleur) => { const p = palette(couleur); return { '--base': p.base, '--fonce': p.fonce, '--clair': p.clair } }

const BOUCLE = 'M0 0C0-12 7-20 20-20C20-8 12 0 0 0Z'
const suite = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const CABOSSE = <><path d="M0-11C8-6 8 6 0 11C-8 6-8-6 0-11Z" fill="var(--m)" />{[-5, 0, 5].map((y) => <circle key={y} cy={y} r="1.4" fill="var(--f)" />)}</>
const GRAIN = <><ellipse rx="12" ry="7.5" transform="rotate(-20)" fill="var(--m)" />{[-4.5, 0, 4.5].map((d) => <circle key={d} cx={d} cy={-d * 0.36} r="1.3" fill="var(--f)" />)}</>
const poser = (points, forme, tour = '') => points.map(([x, y]) => <g key={`${x} ${y}`} transform={`translate(${x} ${y}) ${tour}`}>{forme}</g>)
const losange = (x, y) => <g key={`${x} ${y}`}>{[[15, '--m'], [9, '--f'], [4, '--m']].map(([r, c]) => <path key={r} d={`M${x} ${y - r}l${r} ${r}l${-r} ${r}l${-r} ${-r}z`} fill={`var(${c})`} />)}</g>

// Chaque tuile se répète sans couture : ce qui dépasse d'un bord est redessiné de l'autre côté.
const TUILES = {
  tresses: [24, 8, <><path d="M-1.5 0h3v8h-3zM22.5 0h3v8h-3z" fill="var(--f)" />{[0, 8].flatMap((y) => [[7.4, 35], [16.6, -35]].map(([x, a]) => <ellipse key={`${x} ${y}`} rx="6" ry="3.5" transform={`translate(${x} ${y}) rotate(${a})`} fill="var(--m)" />))}</>],
  vannerie: [48, 48, suite(4, (n) => { const i = n % 2, j = n >> 1; return suite(3, (k) => ((i + j) % 2 ? <path key={`${n} ${k}`} d={`M${i * 24 + 2 + k * 8} ${j * 24 + 2}h4v20h-4z`} fill="var(--f)" /> : <path key={`${n} ${k}`} d={`M${i * 24 + 2} ${j * 24 + 2 + k * 8}h20v4h-20z`} fill="var(--m)" />)) })],
  cabosses: [32, 61.2, poser([[16, 6], [16, 67.2], [0, 36.6], [32, 36.6]], CABOSSE, 'rotate(20) scale(1.2)')],
  braise: [34, 56, poser([[17, 8], [17, 64], [0, 36], [34, 36]], GRAIN)],
  vagues: [24, 60, <><path d="M0 8q6-9 12 0t12 0M0 28q6-9 12 0t12 0" fill="none" stroke="var(--m)" strokeWidth="2.6" /><path d="M6 46h12v4H6zM10 42h4v12h-4z" fill="var(--f)" /></>],
  pagne: [36, 36, [[18, 0], [18, 36], [0, 18], [36, 18]].map(([x, y]) => losange(x, y))],
  boucles: [156, 52, suite(3, (j) => suite(8, (n) => { const i = n - 1; return <path key={`${i} ${j}`} d={BOUCLE} transform={`translate(${i * 26 + (j % 2 ? 13 : 0)} ${j * 26 + 4}) rotate(${(i + j) % 2 ? 90 : 0})`} fill={(i + 3) % 3 ? 'var(--m)' : 'var(--f)'} /> }))],
}

/** Un morceau de papier du commerce. Il remplit la place qu'on lui donne. */
export function Papier({ commerce, echelle = 1 }) {
  const id = `p${useId().replace(/\W/g, '')}`
  const motif = PAPIERS[commerce.sector] ?? 'boucles'
  const { base, fonce, motif: clair } = palette(commerce.color)
  const [l, h, dessin] = TUILES[motif]
  return (
    <svg className="papier" width="100%" height="100%" aria-hidden="true" style={{ '--m': clair, '--f': fonce }}>
      <defs>
        <pattern id={id} width={l} height={h} patternUnits="userSpaceOnUse" patternTransform={`scale(${echelle})`}>{dessin}</pattern>
        {motif === 'braise' && <pattern id={`${id}g`} width="16.83" height="16.83" patternUnits="userSpaceOnUse" patternTransform={`scale(${echelle}) rotate(45)`}><path d="M0 0h3v16.83h-3z" fill={fonce} /></pattern>}
      </defs>
      <rect width="100%" height="100%" fill={base} />
      {motif === 'braise' && <rect width="100%" height="100%" fill={`url(#${id}g)`} />}
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

export const Vignette = ({ commerce, taille = 56, ronde }) => <span className="vignette" style={{ width: taille, height: taille, borderRadius: ronde ? '50%' : taille / 4 }}><Papier commerce={commerce} /></span>

/** Le nœud du paquet. */
export const Noeud = ({ contour = 'var(--fonce)', taille = 72 }) => (
  <svg className="noeud" width={taille} height={taille * 46 / 72} viewBox="0 0 72 46" fill="var(--orange)" stroke={contour} strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <g transform="translate(36 21)">
      {[-1, 1].map((c) => <path key={c} transform={`scale(${c} 1)`} d="M3 3L19 15L12 16L10 23L-3 5Z" />)}
      {[-1, 1].map((c) => <g key={c} transform={`scale(${c} 1)`}><path d="M0 0C9-16 30-19 32-7C34 8 15 12 0 0Z" /><path d="M25-5C18-7 11-4 6-1" fill="none" stroke="var(--ruban-ombre)" strokeLinecap="round" /></g>)}
      <rect x="-6.5" y="-6.5" width="13" height="13" rx="3.5" fill="var(--ruban-clair)" />
    </g>
  </svg>
)

const arrondi = (n) => Math.round(n * 100) / 100
const polaire = (r, a) => `${arrondi(Math.cos(a) * r)} ${arrondi(Math.sin(a) * r)}`
const SPIRALE = `M${suite(121, (i) => polaire(8 + 42 * (i / 120), (i / 120) * 6 * Math.PI - Math.PI / 2)).join('L')}`
const lame = (i, r) => { const de = Math.PI + i * Math.PI / 10 + 0.02, a = Math.PI + (i + 1) * Math.PI / 10 - 0.02; return `M${polaire(14, de)}L${polaire(r, de)}A${r} ${r} 0 0 1 ${polaire(r, a)}L${polaire(14, a)}A14 14 0 0 0 ${polaire(14, de)}Z` }

/** Où en est le client : pétales pour les tampons, spirale pour les points, éventail pour les montants. La valeur peut être décimale. */
export function Progression({ unite, valeur, sur }) {
  const part = borner(sur > 0 ? valeur / sur : 0, 0, 1)
  let dessin
  if (unite === 'STAMPS' && sur <= 10) {
    const n = Math.max(1, Math.round(sur)), fin = Math.min(1, 5.5 / n)
    dessin = <>
      {suite(n, (i) => { const pousse = borner(valeur - i, 0, 1); return (
        <g key={i} transform={`rotate(${360 * i / n}) scale(${fin} 1)`}>
          <path d={BOUCLE} transform="rotate(-45) scale(1.77)" fill="none" stroke="var(--orange)" strokeWidth=".85" strokeLinejoin="round" />
          {pousse > 0 && <><path d={BOUCLE} transform={`rotate(-45) scale(${1.77 * pousse})`} fill="var(--orange)" /><path d={`M0-12V${-12 - 28 * pousse}`} stroke="var(--ruban-clair)" strokeWidth="1.6" strokeLinecap="round" /></>}
        </g>) })}
      <rect x="-7" y="-7" width="14" height="14" rx="4" fill="var(--ruban-clair)" />
    </>
  } else if (unite === 'POINTS') {
    dessin = <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={SPIRALE} stroke="var(--clair)" strokeOpacity=".3" strokeWidth="2" />{part > 0 && <path d={SPIRALE} pathLength="1" strokeDasharray={`${part} 2`} stroke="var(--orange)" strokeWidth="8.5" />}</g>
  } else {
    dessin = <g transform="translate(0 24)">{suite(10, (i) => { const pousse = borner(part * 10 - i, 0, 1); return <g key={i}><path d={lame(i, 52)} fill="none" stroke="var(--clair)" strokeOpacity=".6" strokeWidth="1.2" />{pousse > 0 && <path d={lame(i, 14 + 38 * pousse)} fill={i % 2 ? '#d98a00' : 'var(--orange)'} />}</g> })}<circle r="8" fill="var(--ruban-clair)" /></g>
  }
  return <svg className="progression" viewBox="-64 -64 128 128" aria-hidden="true"><circle r="64" fill="var(--base)" /><circle r="60" fill="var(--fonce)" />{dessin}</svg>
}
