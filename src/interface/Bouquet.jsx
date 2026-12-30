import { Noeud, Papier } from './papier'

const PAPIERS = [['restaurant', '#8A2B20'], ['supermarché', '#016146'], ['boissons', '#B8480F'], ['coiffure', '#7B2D5F']]

/** Quatre papiers de commerces, noués ensemble. Ils s'ouvrent en éventail à l'arrivée. */
export const Bouquet = () => (
  <div className="bouquet" aria-hidden="true">{PAPIERS.map(([sector, color], i) => <span key={sector} style={{ '--angle': `${(i - 1.5) * 22}deg` }}><Papier commerce={{ sector, color }} /></span>)}<Noeud taille={116} contour="var(--sur-orange)" /></div>
)
