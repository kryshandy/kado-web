import { Suspense, useEffect, useRef } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { useSession } from '../session'
import { Choisir, Etiquette } from './communs'
import { Icone } from './icones'

/** En-tête, changement d'espace et menu, communs à tous les espaces connectés. */
export function Coque({ espace, liens, genre = '', children }) {
  const { moi, enLigne, commerce, choisirCommerce, quitter, annoncer } = useSession()
  const aller = useNavigate()
  const { pathname } = useLocation()
  const menu = useRef(null)
  useEffect(() => { // sur téléphone le menu défile : la page ouverte y reste visible, même après une rotation
    const centrer = () => {
      const actif = menu.current?.querySelector('.active')
      if (actif) menu.current.scrollLeft = actif.offsetLeft - (menu.current.clientWidth - actif.offsetWidth) / 2
    }
    centrer()
    window.addEventListener('resize', centrer)
    return () => window.removeEventListener('resize', centrer)
  }, [pathname])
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
          {!enLigne && <Etiquette genre="attention"><Icone nom="horsligne" taille={18} /><span className="texte-reseau">Sans réseau</span></Etiquette>}
          {espaces.length > 1 && (
            <label><span className="sr">Espace</span>
              <Choisir value={['caisse', 'commerce'].includes(espace) ? commerce?.merchantId : `/${espace}`} onChange={changer}>{espaces.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Choisir>
            </label>
          )}
          {espace !== 'app' && <button type="button" className="rond" aria-label="Me déconnecter" title="Me déconnecter" onClick={() => quitter(espace === 'admin' ? '/equipe' : '/ouvrir').catch((e) => annoncer(e.message))}><Icone nom="sortir" /></button>}
        </div>
      </header>
      {liens && (
        <nav ref={menu} className="menu" aria-label="Menu">
          {liens.map(({ vers, nom, icone, fort, exact }) => <NavLink key={vers} to={vers} end={exact} className={({ isActive }) => `${isActive ? 'active' : ''} ${fort ? 'fort' : ''}`}><Icone nom={icone} />{nom}</NavLink>)}
        </nav>
      )}
      <main><Suspense fallback={<p>Chargement…</p>}>{children}</Suspense></main>
    </div>
  )
}
