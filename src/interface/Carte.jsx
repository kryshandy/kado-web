import { Link } from 'react-router'
import { nombre } from './formats'
import { Ruban, Tampon } from './icones'

// « 12 500 » ne doit pas se couper entre deux lignes.
const souder = (texte) => texte.replace(/(\d) (?=\d{3}|FCFA|%)/g, '$1\u00a0')

export function Carte({ commerce, programme, vers }) {
  const { text, unit, value = 0, next } = programme ?? {}
  const Balise = vers ? Link : 'div'
  return (
    <Balise className="carte" style={{ background: commerce.color }} {...(vers && { to: vers })}>
      <Ruban />
      <div><strong>{commerce.name}</strong><p>{text ? souder(text) : 'Pas encore de règle de fidélité'}</p></div>
      {programme && (
        <div className="ligne entre">
          {unit === 'STAMPS' && next <= 10
            ? <span className="tampons">{Array.from({ length: next }, (_, i) => <Tampon key={i} plein={i < value} />)}</span>
            : <span className="jauge"><i style={{ width: `${Math.min(100, (value / next) * 100)}%` }} /></span>}
          <b>{nombre(value)} sur {nombre(next)}</b>
        </div>
      )}
    </Balise>
  )
}
