import { Suspense } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { useSession } from '../session'
import { Etiquette } from './communs'
import { Icone } from './icones'

/** En-tête, changement d'espace et menu, communs à tous les espaces connectés. */
export function Coque({ espace, liens, genre = '', children }) {
  const { moi, enLigne, commerce, choisirCommerce } = useSession()
  const aller = useNavigate()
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
          {!enLigne && <Etiquette genre="attention"><Icone nom="horsligne" taille={18} />Sans réseau</Etiquette>}
          {espaces.length > 1 && (
            <label><span className="sr">Espace</span>
              <select value={['caisse', 'commerce'].includes(espace) ? commerce?.merchantId : `/${espace}`} onChange={changer}>{espaces.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            </label>
          )}
        </div>
      </header>
      {liens && (
        <nav className="menu" aria-label="Menu">
          {liens.map(({ vers, nom, icone, fort, exact }) => <NavLink key={vers} to={vers} end={exact} className={({ isActive }) => `${isActive ? 'active' : ''} ${fort ? 'fort' : ''}`}><Icone nom={icone} />{nom}</NavLink>)}
        </nav>
      )}
      <main><Suspense fallback={<p>Chargement…</p>}>{children}</Suspense></main>
    </div>
  )
}
