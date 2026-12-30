// @vitest-environment jsdom
// Chaque écran s'affiche avec de vraies réponses du serveur, enregistrées dans contrats/reponses.json.
import 'fake-indexeddb/auto'
import { webcrypto } from 'node:crypto'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Component } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import reponses from '../contrats/reponses.json'
import ticket from '../contrats/ticket-hors-ligne.json'
import { bd } from './coeur/base'
import Accueil from './pages/Accueil'
import Caisse from './pages/Caisse'
import Connexion from './pages/Connexion'
import Developpeurs from './pages/Developpeurs'
import Admin from './pages/admin/Admin'
import Client from './pages/client/Client'
import Commerce from './pages/commerce/Commerce'
import { Session, useSession } from './session'

const commerce = reponses['client GET /me/cards'][0].merchant.id
const cadeau = reponses['client GET /me/cards'][0].rewards[0].id
const regle = reponses['commerce GET /merchant/programs'][0].id
const locales = { 'POST /auth/refresh': { access: 'essai' }, 'POST /me/devices': { deviceId: ticket.appareil, encryptionKey: ticket.cleChiffrement } }
let qui, inconnues, pannes, change

beforeEach(async () => {
  [inconnues, pannes, change] = [[], [], {}]
  vi.stubGlobal('crypto', webcrypto)
  vi.stubGlobal('fetch', async (adresse, { method: envoyee, headers }) => {
    const method = headers['X-HTTP-Method-Override'] ?? envoyee
    const chemin = adresse.replace('/api/v1', '').split('?')[0].replace(/(shops|rewards|tickets)\/[^/]+/, '$1/{}')
    const corps = change[`${method} ${chemin}`]?.() ?? locales[`${method} ${chemin}`] ?? reponses[`${qui} ${method} ${chemin}`] ?? reponses[`client ${method} ${chemin}`]
    if (!corps) inconnues.push(`${qui} ${method} ${chemin}`)
    return Response.json(corps ?? { error: { code: 'NOT_FOUND', message: 'Introuvable.' } }, { status: corps ? 200 : 404 })
  })
  for (const magasin of ['cache', 'appareils', 'tickets', 'ventes']) await (await bd()).clear(magasin)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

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

const ouvrir = (chemin) => render(<MemoryRouter initialEntries={[chemin]}><Session><Pret><Routes><Route path="/app/*" element={<Client />} /><Route path="/caisse/*" element={<Caisse />} /></Routes></Pret></Session></MemoryRouter>)
const avancer = (ms) => act(() => vi.advanceTimersByTimeAsync(ms))
const accelerer = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'], shouldAdvanceTime: true })

it('un code n’est dit expiré que si le serveur confirme que personne ne l’a scanné', async () => {
  accelerer()
  qui = 'commerce'
  const suivi = 'GET /cashier/tickets/{}'
  const afficher = async () => {
    ouvrir('/caisse')
    fireEvent.click(await screen.findByRole('button', { name: '5' }))
    fireEvent.click(screen.getByRole('button', { name: 'Afficher le code' }))
    await screen.findByText('En attente du scan du client…')
  }
  // Scanné pendant une coupure de la caisse : dix minutes plus tard, on ne propose pas de refaire un code.
  await afficher()
  change[suivi] = () => { throw new TypeError('coupé') }
  await avancer(10 * 60_000)
  await avancer(3000)
  await screen.findByText('Vérification en attente')
  change[suivi] = () => reponses[`commerce ${suivi} (scanné)`]
  await avancer(3000)
  await screen.findByText(/1 tampon pour/)
  cleanup()
  change = {}
  await afficher()
  await avancer(10 * 60_000)
  await avancer(3000)
  await screen.findByText('Ce code a expiré')
}, 20_000)

it('un cadeau déjà scanné par la caisse se met à jour, même en revenant sur la page', async () => {
  accelerer()
  qui = 'client'
  const cartes = structuredClone(reponses['client GET /me/cards'])
  cartes[0].rewards[0].status = 'RESERVED'
  change['GET /me/cards'] = () => cartes
  ouvrir(`/app/cadeaux/${cadeau}`)
  await screen.findByText('J’ai reçu mon cadeau')
  cartes[0].rewards = [] // la caisse confirme la remise
  await avancer(3000)
  await screen.findByText('Bon cadeau !')
}, 20_000)

it('deux appuis rapprochés ne publient la règle qu’une fois', async () => {
  qui = 'commerce'
  let publiees = 0
  change['POST /merchant/programs'] = () => { publiees++; return { id: 'neuve' } }
  render(<MemoryRouter initialEntries={['/commerce/regles/nouvelle']}><Session><Pret><Routes><Route path="/commerce/*" element={<Commerce />} /></Routes></Pret></Session></MemoryRouter>)
  const bouton = await screen.findByRole('button', { name: 'Publier la règle' })
  act(() => { bouton.click(); bouton.click() })
  await waitFor(() => expect(publiees).toBe(1))
  await act(() => new Promise((r) => setTimeout(r, 100)))
  expect(publiees).toBe(1)
})

it('la copie s’affiche sans attendre, puis se remet à jour quand le serveur répond', async () => {
  qui = 'client'
  ouvrir('/app')
  await screen.findAllByText(/Marché Horizon/)
  cleanup()
  accelerer()
  change['GET /me/cards'] = () => { throw new TypeError('coupé') }
  const { container } = ouvrir('/app')
  await screen.findAllByText(/Marché Horizon/)
  await waitFor(() => expect(container.textContent).toMatch(/données du/i))
  change = {}
  await avancer(13_000)
  await waitFor(() => expect(container.textContent).not.toMatch(/données du/i))
})

it('un code accepté juste avant une coupure n’est pas renvoyé', async () => {
  qui = 'client'
  let entrees = 0
  change['POST /auth/refresh'] = () => { throw new TypeError('coupé') }
  change['POST /auth/code'] = () => ({})
  change['POST /auth/login'] = () => { entrees++; return { access: 'essai' } }
  change['GET /me'] = () => { throw new TypeError('coupé') }
  render(<MemoryRouter initialEntries={['/connexion']}><Session><Routes><Route path="/connexion" element={<Connexion />} /><Route path="*" element={<p>Entré</p>} /></Routes></Session></MemoryRouter>)
  fireEvent.change(await screen.findByLabelText(/numéro/i), { target: { value: '690000002' } })
  fireEvent.click(screen.getByRole('button', { name: /Recevoir le code/ }))
  fireEvent.change(await screen.findByLabelText(/code/i), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: /Me connecter/ }))
  await screen.findByText(/réseau/i)
  delete change['GET /me']
  fireEvent.click(screen.getByRole('button', { name: /Me connecter/ }))
  await screen.findByText('Entré')
  expect(entrees).toBe(1)
})
