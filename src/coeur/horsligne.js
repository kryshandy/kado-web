import { appeler, ErreurKado, horsReseau } from './api'
import { bd, ecrire, lire, retirer, tout } from './base'
import { cleDeChiffrement, creerCles, sceller } from './signature'

const maintenant = () => Math.floor(Date.now() / 1000)

function nomAppareil() {
  const systeme = ['Android', 'iPhone', 'iPad', 'Windows', 'Mac', 'Linux'].find((s) => navigator.userAgent.includes(s)) ?? 'appareil'
  return `Kado web, ${systeme}`
}

// --- Caisse -------------------------------------------------------------

export const caisseDe = (commerce) => lire('appareils', `caisse|${commerce}`)

/** Un responsable autorise cet appareil une fois, avec du réseau. Ensuite il encaisse seul. */
export async function autoriserCaisse(commerce, nom, magasin) {
  const { prive, publique } = await creerCles()
  const { deviceId, encryptionKey } = await appeler('POST', '/merchant/terminals', { publicKey: publique, label: nom, ...(magasin && { storeId: magasin }) })
  const caisse = { id: deviceId, nom, prive, chiffre: await cleDeChiffrement(encryptionKey), dernier: 0 }
  await ecrire('appareils', caisse, `caisse|${commerce}`)
  return caisse
}

const jetonDe = (v, caisse) => sceller('O', { n: v.n, a: v.montant, t: v.moment, s: v.matricule }, caisse)

export async function vendreHorsLigne({ commerce, montant, matricule, client }) {
  const cle = `caisse|${commerce}`
  // Le numéro et la vente sont gardés AVANT la signature : fermer la page ne crée jamais deux ventes sous le même numéro.
  const tx = (await bd()).transaction(['appareils', 'ventes'], 'readwrite')
  const caisse = await tx.objectStore('appareils').get(cle)
  // Le serveur refuserait cette vente plus tard, une fois le client parti : on le dit tout de suite.
  if (client && (await tx.objectStore('ventes').getAll()).some((v) => v.client === client)) {
    throw new ErreurKado('CLIENT_CODE_USED', 'Ce code vient déjà de servir. Le client en montre un nouveau dans 30 secondes au plus.')
  }
  const n = caisse.dernier + 1
  const vente = { caisse: caisse.id, n, commerce, montant, moment: maintenant(), matricule, client, etat: 'A_ENVOYER' }
  tx.objectStore('appareils').put({ ...caisse, dernier: n }, cle)
  tx.objectStore('ventes').put(vente)
  await tx.done
  vente.jeton = await jetonDe(vente, caisse)
  await ecrire('ventes', vente)
  return vente
}

export const ventesDe = async (commerce) => (await tout('ventes')).filter((v) => v.commerce === commerce).sort((a, b) => b.n - a.n)
export const oublierVente = (vente) => retirer('ventes', [vente.caisse, vente.n])

/** Envoie la file. Une vente reste ici tant que le serveur n'a pas répondu pour elle. */
async function envoyerLot(commerce) {
  const caisse = await caisseDe(commerce)
  const lot = (await ventesDe(commerce)).filter((v) => v.etat === 'A_ENVOYER').reverse().slice(0, 50)
  if (!lot.length) return 0
  for (const v of lot) v.jeton ??= await jetonDe(v, caisse)
  const { results } = await appeler('POST', '/cashier/sync', { sales: lot.map((v) => ({ sale: v.jeton, ...(v.client && { client: v.client }) })) })
  for (const [i, r] of results.entries()) {
    await ecrire('ventes', { ...lot[i], etat: r.status === 'REJECTED' ? 'REFUSEE' : 'ENVOYEE', resultat: r })
  }
  // Appareil bloqué par un responsable : on oublie ses clés, pour qu'il puisse être autorisé de nouveau.
  if (results.some((r, i) => r.code === 'DEVICE_REVOKED' && lot[i].caisse === caisse?.id)) await retirer('appareils', `caisse|${commerce}`)
  return lot.length
}

// Deux envois en même temps (minuterie et bouton) ne feraient pas de doublon, mais du travail inutile.
let envoi = Promise.resolve()
export function envoyerVentes(commerce) {
  envoi = envoi.catch(() => {}).then(async () => {
    while ((await envoyerLot(commerce)) === 50) { /* lot suivant */ }
    const vieilles = (await ventesDe(commerce)).filter((v) => v.etat === 'ENVOYEE' && v.moment < maintenant() - 86_400)
    await Promise.all(vieilles.map(oublierVente))
  })
  return envoi
}

// --- Client -------------------------------------------------------------

/** Prépare ce téléphone à montrer un code sans réseau. */
export async function preparerTelephone(compte) {
  const cle = `telephone|${compte}`
  const connu = await lire('appareils', cle)
  if (connu) return connu
  const { prive, publique } = await creerCles()
  const { deviceId, encryptionKey } = await appeler('POST', '/me/devices', { publicKey: publique, label: nomAppareil() })
  const telephone = { id: deviceId, prive, chiffre: await cleDeChiffrement(encryptionKey) }
  await ecrire('appareils', telephone, cle)
  return telephone
}
export const telephoneDe = (compte) => lire('appareils', `telephone|${compte}`)
export const oublierTelephone = (compte) => retirer('appareils', `telephone|${compte}`)
export const codeClient = (telephone) => sceller('C', { t: maintenant() }, telephone)

export const garderTicket = (jeton, compte) => ecrire('tickets', { jeton, compte, date: Date.now() })
export const ticketsGardes = async (compte) => (await tout('tickets')).filter((t) => !t.compte || t.compte === compte)
export const oublierTicket = (jeton) => retirer('tickets', jeton)

const aRetenter = (erreur) => horsReseau(erreur) || ['UNAUTHENTICATED', 'TOO_MANY_REQUESTS', 'INTERNAL'].includes(erreur.code)
const enCours = new Set() // sinon l'envoi automatique réclamerait le même ticket au même moment : « déjà compté » dès le premier scan

/** D'abord gardé, ensuite réclamé. Une erreur passagère garde le ticket : elle porte alors `garde`. */
export async function reclamer(jeton, compte) {
  enCours.add(jeton)
  try {
    await garderTicket(jeton, compte)
    const gain = await appeler('POST', '/scan', { token: jeton })
    await oublierTicket(jeton)
    return gain
  } catch (erreur) {
    erreur.garde = aRetenter(erreur)
    if (!erreur.garde) await oublierTicket(jeton)
    throw erreur
  } finally {
    enCours.delete(jeton)
  }
}

/** Réclame les tickets gardés. Rend ce qui a été gagné ou refusé, pour le montrer. */
export async function envoyerTickets(compte) {
  const bilans = []
  for (const { jeton } of await ticketsGardes(compte)) {
    if (enCours.has(jeton)) continue
    try {
      bilans.push({ gain: await appeler('POST', '/scan', { token: jeton }) })
    } catch (erreur) {
      if (aRetenter(erreur)) break // on réessaiera
      bilans.push({ erreur })
    }
    await oublierTicket(jeton)
  }
  return bilans
}
