import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { jour, nombre, phrase, souder, unites } from './formats'
import { Noeud, Papier, Progression, tons } from './papier'

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true

/** Fait avancer une valeur de l'ancienne à la nouvelle : le pétale pousse sous les yeux du client. */
function useMontee(depuis, valeur) {
  const [vue, setVue] = useState(depuis ?? valeur)
  useEffect(() => {
    if (depuis == null || calme()) { setVue(valeur); return }
    let image, debut
    const avancer = (t) => {
      debut ??= t + 350
      const part = Math.min(1, Math.max(0, (t - debut) / 900))
      setVue(depuis + (valeur - depuis) * (1 - (1 - part) ** 3))
      if (part < 1) image = requestAnimationFrame(avancer)
    }
    image = requestAnimationFrame(avancer)
    return () => cancelAnimationFrame(image)
  }, [depuis, valeur])
  return vue
}

/** La carte de fidélité : un paquet au papier du commerce. Son étiquette dit où en est le client, son rabat ce qu'il va gagner. */
export function Carte({ commerce, programme, cadeau, depuis, pret, annonce, vers, versCadeau }) {
  const { text, unit = 'STAMPS', value = 0, next, nextReward } = programme ?? {}
  const sur = next ?? (programme ? Math.max(value, 1) : 5)
  const vue = useMontee(depuis, value)
  const donne = Boolean(cadeau || pret)
  const presse = cadeau && new Date(cadeau.expiresAt) - Date.now() < 7 * 86_400_000
  const haut = cadeau ? (presse ? `À utiliser jusqu’au ${jour(cadeau.expiresAt)}` : 'Votre cadeau est prêt') : pret ? 'Paquet complet' : 'Votre cadeau'
  const quoi = cadeau?.label ?? nextReward ?? text ?? annonce ?? 'Bientôt annoncé par la boutique'
  return (
    <div className={`carte ${donne ? 'prete' : ''} ${presse ? 'presse' : ''}`} style={tons(commerce.color)}>
      {vers && <Link className="carte-lien" to={vers} aria-label={`Carte ${commerce.name}`} />}
      <div className="carte-papier">
        <Papier commerce={commerce} />
        <div className="carte-etiquette"><div>
          <strong>{commerce.name}</strong>
          {programme ? <><b>{nombre(value)}</b><span>sur {unites(sur, unit)}</span></> : <span>{annonce ? 'Carte neuve' : 'Pas encore de règle de fidélité'}</span>}
        </div></div>
        <Progression unite={unit} valeur={vue} sur={sur} />
      </div>
      <div className="carte-rabat">
        <Noeud />
        <p><span>{haut}</span><b>{souder(phrase(quoi))}</b></p>
        {donne ? versCadeau && <Link className="bouton mini" to={versCadeau}>Ouvrir</Link> : programme && <small>Encore {unites(Math.max(0, sur - value), unit)}</small>}
      </div>
    </div>
  )
}

/** Les cartes rangées l'une sur l'autre, la plus proche du cadeau devant. À la suite quand il y a la place. */
export function PileDeCartes({ cartes }) {
  const avance = (c) => (c.rewards.length ? 2 : c.programs.length ? c.programs[0].value / Math.max(1, c.programs[0].next) : -1)
  const triees = [...cartes].sort((a, b) => avance(a) - avance(b))
  return <div className="pile-cartes">{triees.map((c, i) => (
    <div key={c.merchant.id} className={c.rewards.length ? 'avec-cadeau' : ''} style={{ '--rang': i }}><Carte commerce={c.merchant} programme={c.programs[0]} cadeau={c.rewards[0]} vers={`/app/cartes/${c.merchant.id}`} versCadeau={c.rewards[0] && `/app/cadeaux/${c.rewards[0].id}`} /></div>
  ))}</div>
}

/** Le papier s'écarte et montre le cadeau. */
export function Deballage({ commerce, children }) {
  const [ouvert, setOuvert] = useState(false)
  const contenu = useRef(null)
  useEffect(() => { if (ouvert) contenu.current.focus({ preventScroll: true }) }, [ouvert])
  return (
    <div className={`deballage ${ouvert ? 'ouvert' : ''}`} style={tons(commerce.color)}>
      <div ref={contenu} className="deballe" tabIndex={-1} inert={!ouvert}>{children}</div>
      <button type="button" className="emballage" onClick={() => setOuvert(true)} inert={ouvert} aria-label="Ouvrir le cadeau">
        <span><Papier commerce={commerce} echelle={1.5} /></span><span><Papier commerce={commerce} echelle={1.5} /></span>
        <i /><Noeud taille={150} /><b>Touchez pour ouvrir</b>
      </button>
    </div>
  )
}
