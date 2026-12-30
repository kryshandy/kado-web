import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { useSession } from '../session'
import { Bouton, Choisir, Etiquette, Fenetre } from './communs'
import { Icone } from './icones'

/** En-tête, changement d'espace et menu, communs à tous les espaces connectés. */
export function Coque({ espace, liens, genre = '', retour, children }) {
  const { moi, enLigne, commerce, choisirCommerce, quitter } = useSession()
  const aller = useNavigate()
  const { pathname } = useLocation()
  const menu = useRef(null)
  const [sortie, setSortie] = useState(false)
  useEffect(() => { // sur téléphone le menu défile : la page ouverte y reste visible, même après une rotation
    const centrer = () => {
      const actif = menu.current?.querySelector('.active')
      if (actif) menu.current.scrollLeft = actif.offsetLeft - (menu.current.clientWidth - actif.offsetWidth) / 2
    }
    centrer()
    window.addEventListener('resize', centrer)
    return () => window.removeEventListener('resize', centrer)
  }, [pathname])
  const page = liens?.filter((l) => pathname === l.vers || (!l.exact && pathname.startsWith(`${l.vers}/`))).at(-1)?.nom ?? (espace === 'caisse' ? 'Caisse' : null)
  useEffect(() => { document.title = page ? `${page} · Kado` : 'Kado'; return () => { document.title = 'Kado, vos cartes de fidélité' } }, [page])
  const espaces = [['/app', 'Mes cartes'], ...moi.jobs.map((j) => [j.merchantId, j.merchant]), ...(moi.adminRole ? [['/admin', 'Équipe Kado']] : [])]
  const changer = ({ target: { value } }) => {
    if (value.startsWith('/')) return aller(value)
    choisirCommerce(value)
    const role = moi.jobs.find((j) => j.merchantId === value).role
    aller(role === 'CASHIER' ? '/caisse' : role === 'SUPERVISOR' ? '/commerce/operations' : '/commerce')
  }
  return (
    <div className={`coque ${genre}`}>
      <header className="entete">
        <img src="/kado-logo.svg" alt="Kado" width="104" height="28" />
        <div className="ligne">
          {retour && <Link className="rond" to={retour} aria-label="Tableau de bord" title="Tableau de bord"><Icone nom="graphique" /></Link>}
          {!enLigne && <Etiquette genre="attention"><Icone nom="horsligne" taille={18} /><span className="texte-reseau">Sans réseau</span></Etiquette>}
          {espaces.length > 1 && (
            <label><span className="sr">Espace</span>
              <Choisir value={['caisse', 'commerce'].includes(espace) ? commerce?.merchantId : `/${espace}`} onChange={changer}>{espaces.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Choisir>
            </label>
          )}
          {espace !== 'app' && <button type="button" className="rond" aria-label="Me déconnecter" title="Me déconnecter" onClick={() => setSortie(true)}><Icone nom="sortir" /></button>}
        </div>
      </header>
      {liens && (
        <nav ref={menu} className="menu" aria-label="Menu">
          {liens.map(({ vers, nom, icone, fort, exact }) => <NavLink key={vers} to={vers} end={exact} className={({ isActive }) => `${isActive ? 'active' : ''} ${fort ? 'fort' : ''}`}><Icone nom={icone} />{nom}</NavLink>)}
        </nav>
      )}
      {sortie && <Fenetre titre="Se déconnecter ?" fermer={() => setSortie(false)}><p>Pour revenir, il faudra un nouveau code.</p><Bouton onClick={() => quitter(espace === 'admin' ? '/equipe' : '/ouvrir')}>Me déconnecter</Bouton></Fenetre>}
      <main><Suspense fallback={<p>Chargement…</p>}>{children}</Suspense></main>
    </div>
  )
}
