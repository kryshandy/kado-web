import { Component, lazy, StrictMode, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { useRegisterSW } from 'virtual:pwa-register/react'
import '@fontsource/montserrat/latin-700.css'
import '@fontsource/montserrat/latin-800.css'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import './styles.css'
import { Session, espaceDe, useSession } from './session'
import Accueil from './pages/Accueil'

// Un client ne télécharge pas les pages d'administration tant qu'il ne les ouvre pas.
const Connexion = lazy(() => import('./pages/Connexion'))
const Ticket = lazy(() => import('./pages/Ticket'))
const Inscrire = lazy(() => import('./pages/Inscrire'))
const Developpeurs = lazy(() => import('./pages/Developpeurs'))
const Client = lazy(() => import('./pages/client/Client'))
const Caisse = lazy(() => import('./pages/Caisse'))
const Commerce = lazy(() => import('./pages/commerce/Commerce'))
const Admin = lazy(() => import('./pages/admin/Admin'))

const Attente = () => <div className="seul centre"><p role="status">Kado s’ouvre…</p></div>

/** Une erreur d'affichage montre une sortie, jamais une page blanche. */
class Secours extends Component {
  state = { erreur: false }
  static getDerivedStateFromError() { return { erreur: true } }
  render() {
    if (!this.state.erreur) return this.props.children
    return <div className="seul pile"><h1>Cette page ne s’affiche pas</h1><p>Vos points et les ventes gardées sur cet appareil ne sont pas touchés.</p><button type="button" className="bouton" onClick={() => window.location.assign('/ouvrir')}>Revenir à l’accueil</button></div>
  }
}

function Reserve({ si, entree = '/connexion', children }) {
  const { moi } = useSession()
  const { pathname } = useLocation()
  if (moi === undefined) return <Attente />
  if (!moi || (entree === '/equipe' && !si(moi))) return <Navigate to={entree} state={{ retour: pathname }} replace />
  // Simple confort d'affichage : le serveur revérifie chaque droit à chaque demande.
  return si(moi) ? children : <Navigate to="/app" replace />
}

function Ouvrir() {
  const { moi } = useSession()
  return moi === undefined ? <Attente /> : <Navigate to={moi ? espaceDe(moi) : '/connexion'} replace />
}

function MiseAJour() {
  const { annoncer } = useSession()
  const { needRefresh: [prete], updateServiceWorker } = useRegisterSW()
  useEffect(() => { if (prete) annoncer('Une nouvelle version de Kado est prête.', ['Mettre à jour', () => updateServiceWorker(true)]) }, [prete, annoncer, updateServiceWorker])
  return null
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Session>
        <MiseAJour />
        <Secours><Suspense fallback={<Attente />}>
          <Routes>
            <Route path="/" element={<Accueil />} />
            <Route path="/ouvrir" element={<Ouvrir />} />
            <Route path="/connexion" element={<Connexion />} />
            <Route path="/equipe" element={<Connexion equipe key="equipe" />} />
            <Route path="/q" element={<Ticket />} />
            <Route path="/developpeurs" element={<Developpeurs />} />
            <Route path="/inscrire" element={<Reserve si={() => true}><Inscrire /></Reserve>} />
            <Route path="/app/*" element={<Reserve si={() => true}><Client /></Reserve>} />
            <Route path="/caisse/*" element={<Reserve si={(m) => m.jobs.length}><Caisse /></Reserve>} />
            <Route path="/commerce/*" element={<Reserve si={(m) => m.jobs.some((j) => j.role !== 'CASHIER')}><Commerce /></Reserve>} />
            <Route path="/admin/*" element={<Reserve si={(m) => m.adminRole} entree="/equipe"><Admin /></Reserve>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense></Secours>
      </Session>
    </BrowserRouter>
  </StrictMode>,
)
