// @vitest-environment jsdom
// Chaque écran s'affiche avec de vraies réponses du serveur, enregistrées dans contrats/reponses.json.
import 'fake-indexeddb/auto'
import { webcrypto } from 'node:crypto'
import { cleanup, render, waitFor } from '@testing-library/react'
import { Component } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import reponses from '../contrats/reponses.json'
import ticket from '../contrats/ticket-hors-ligne.json'
import { bd } from './coeur/base'
import Accueil from './pages/Accueil'
import Caisse from './pages/Caisse'
import Developpeurs from './pages/Developpeurs'
import Admin from './pages/admin/Admin'
import Client from './pages/client/Client'
import Commerce from './pages/commerce/Commerce'
import { Session, useSession } from './session'

const commerce = reponses['client GET /me/cards'][0].merchant.id
const cadeau = reponses['client GET /me/cards'][0].rewards[0].id
const regle = reponses['commerce GET /merchant/programs'][0].id
const locales = { 'POST /auth/refresh': { access: 'essai' }, 'POST /me/devices': { deviceId: ticket.appareil, encryptionKey: ticket.cleChiffrement } }
let qui, inconnues, pannes

beforeEach(async () => {
  [inconnues, pannes] = [[], []]
  vi.stubGlobal('crypto', webcrypto)
  vi.stubGlobal('fetch', async (adresse, { method }) => {
    const chemin = adresse.replace('/api/v1', '').split('?')[0].replace(/(shops|rewards)\/[^/]+/, '$1/{}')
    const corps = locales[`${method} ${chemin}`] ?? reponses[`${qui} ${method} ${chemin}`] ?? reponses[`client ${method} ${chemin}`]
    if (!corps) inconnues.push(`${qui} ${method} ${chemin}`)
    return Response.json(corps ?? { error: { code: 'NOT_FOUND', message: 'Introuvable.' } }, { status: corps ? 200 : 404 })
  })
  for (const magasin of ['cache', 'appareils', 'tickets', 'ventes']) await (await bd()).clear(magasin)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

class Garde extends Component {
  state = {}
  static getDerivedStateFromError(erreur) { return { erreur } }
  componentDidCatch(erreur) { pannes.push(erreur.message) }
  render() { return this.state.erreur ? null : this.props.children }
}
const Pret = ({ children }) => (useSession().moi ? children : null)

const ECRANS = [
  ['client', '/app', 'Marché Horizon'], ['client', `/app/cartes/${commerce}`, 'Achat annulé'], ['client', `/app/cartes/${commerce}/partage`, '14/03'],
  ['client', '/app/code', '30 secondes'], ['client', '/app/cadeaux', 'Un cadeau'], ['client', `/app/cadeaux/${cadeau}`, 'Un cadeau'],
  ['client', '/app/decouvrir', 'Déjà dans vos cartes'], ['client', `/app/decouvrir/${commerce}`, 'Dans mes cartes'], ['client', '/app/partages', 'Marché Horizon'], ['client', '/app/rappels', 'Un cadeau vous attend'], ['client', '/app/profil', 'Appareil de test'],
  ['commerce', '/caisse', 'Montant'], ['commerce', '/commerce', 'Ont acheté sous 3 jours'], ['commerce', '/commerce/regles', 'Fidélité'],
  ['commerce', `/commerce/regles/${regle}`, 'un cadeau'], ['commerce', '/commerce/regles/nouvelle', 'Nouvelle règle'], ['commerce', '/commerce/clients', 'Awa'],
  ['commerce', '/commerce/operations', 'Montant tapé deux fois'], ['commerce', '/commerce/equipe', 'Serge Tabi'], ['commerce', '/commerce/caisses', 'Appareil de test'],
  ['commerce', '/commerce/logiciel', 'Caisse Essos'], ['commerce', '/commerce/reglages', 'Rond-point Essos'],
  ['admin', '/admin', 'Clients'], ['admin', '/admin/activite', 'Rappels touchés'], ['admin', '/admin/commerces', 'Marché Horizon'], ['admin', '/admin/clients', 'Motif'], ['admin', '/admin/operations', 'Montant tapé deux fois'],
  ['admin', '/admin/fraude', '1042'], ['admin', '/admin/appareils', 'Appareil de test'], ['admin', '/admin/api', 'Caisse Essos'], ['admin', '/admin/equipe', 'Équipe Kado'], ['admin', '/admin/journal', 'Marché Horizon'],
  ['client', '/', 'Je suis client'], ['client', '/developpeurs', 'API'],
]

it.each(ECRANS)('%s ouvre %s', async (role, chemin, attendu) => {
  qui = role
  const { container } = render(
    <MemoryRouter initialEntries={[chemin]}><Session><Garde><Pret><Routes>
      <Route path="/" element={<Accueil />} /><Route path="/developpeurs" element={<Developpeurs />} />
      <Route path="/app/*" element={<Client />} /><Route path="/caisse/*" element={<Caisse />} />
      <Route path="/commerce/*" element={<Commerce />} /><Route path="/admin/*" element={<Admin />} />
    </Routes></Pret></Garde></Session></MemoryRouter>,
  )
  const texte = () => `${container.textContent} ${[...container.querySelectorAll('input')].map((i) => i.value).join(' ')}`
  await waitFor(() => { if (!pannes.length) expect(texte()).toContain(attendu) }, { timeout: 4000 })
  expect(pannes).toEqual([])
  expect(inconnues).toEqual([])
})

it('Découvrir montre aussi les commerces que le client n’a pas encore', async () => {
  qui = 'client'
  const avant = reponses['client GET /shops']
  reponses['client GET /shops'] = [...avant, { ...avant[0], id: 'autre', name: 'Boulangerie du Rond-point' }]
  try {
    const { container } = render(<MemoryRouter initialEntries={['/app/decouvrir']}><Session><Pret><Routes><Route path="/app/*" element={<Client />} /></Routes></Pret></Session></MemoryRouter>)
    await waitFor(() => expect(container.textContent).toMatch(/À découvrir.*Boulangerie du Rond-point.*Déjà dans vos cartes.*Marché Horizon/s), { timeout: 4000 })
  } finally { reponses['client GET /shops'] = avant }
})
