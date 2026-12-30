import { ecrire, lire } from './base'

export class ErreurKado extends Error {
  constructor(code, message, details) {
    super(message)
    this.code = code
    this.details = details
  }
}
export const horsReseau = (e) => e?.code === 'HORS_RESEAU'

// Le jeton d'accès reste en mémoire ; le jeton long est dans un cookie illisible par JavaScript.
let acces = null
let commerce = null
let renouvellement = null
let deconnecte = () => {}

export const definirAcces = (jeton) => { acces = jeton }
export const definirCommerce = (id) => { commerce = id }
export const surDeconnexion = (fonction) => { deconnecte = fonction }

// Le serveur peut dormir : son réveil prend jusqu'à une minute. Entrer n'a pas de secours local, donc on attend.
const REVEIL = 70_000

async function envoyer(methode, chemin, corps, patience = chemin.startsWith('/auth/') ? REVEIL : 8000) {
  let reponse
  const lecture = methode === 'GET'
  try {
    reponse = await fetch(`/api/v1${chemin}`, {
      // Une lecture part en POST : le cache devant le site peut servir une page à la place d'un GET, jamais d'un POST.
      method: lecture ? 'POST' : methode,
      headers: {
        'Content-Type': 'application/json', 'X-Kado-Client': 'web',
        ...(lecture && { 'X-HTTP-Method-Override': 'GET' }),
        ...(acces && { Authorization: `Bearer ${acces}` }),
        ...(commerce && { 'X-Kado-Merchant': commerce }),
      },
      body: corps === undefined ? undefined : JSON.stringify(corps),
      signal: AbortSignal.timeout(patience), // trop lent : même conduite que sans réseau
    })
  } catch (e) {
    throw new ErreurKado('HORS_RESEAU', e?.name === 'TimeoutError' ? 'Kado met du temps à répondre. Réessayez dans un instant.' : 'Pas de réseau pour le moment.')
  }
  if (reponse.status === 204) return null
  const json = await reponse.json().catch(() => undefined)
  if (reponse.ok && json !== undefined) return json
  // Le relais répond à la place du serveur (panne, ou page du site) : même conduite que sans réseau.
  if (!json?.error && (reponse.ok || reponse.status >= 500)) throw new ErreurKado('HORS_RESEAU', 'Kado ne répond pas pour le moment.')
  throw new ErreurKado(json?.error?.code ?? 'INTERNAL', json?.error?.message ?? 'Une erreur est survenue. Réessayez.', json?.error?.details)
}

/** Une seule demande à la fois, même si dix écrans découvrent ensemble que l'accès a expiré. */
export function renouveler() {
  renouvellement ??= envoyer('POST', '/auth/refresh', {})
    .then((r) => { acces = r.access })
    .finally(() => { renouvellement = null })
  return renouvellement
}

export async function appeler(methode, chemin, corps, patience) {
  try {
    return await envoyer(methode, chemin, corps, patience)
  } catch (e) {
    if (e.code !== 'UNAUTHENTICATED' || chemin.startsWith('/auth/')) throw e
    acces = null
    try {
      await renouveler()
    } catch (refus) {
      if (refus.code === 'UNAUTHENTICATED') deconnecte() // trop d'essais ou panne : la session reste bonne
      throw refus
    }
    return envoyer(methode, chemin, corps, patience)
  }
}

export const copieDe = (chemin, proprietaire) => lire('cache', `${proprietaire}|${commerce ?? ''}|${chemin}`)

/** Lecture avec secours local : sans réseau, on rend la dernière copie et sa date. */
export async function lireAvecCopie(chemin, proprietaire) {
  const cle = `${proprietaire}|${commerce ?? ''}|${chemin}`
  try {
    const donnees = await appeler('GET', chemin)
    await ecrire('cache', { donnees, date: Date.now() }, cle)
    return { donnees, date: null }
  } catch (e) {
    const copie = horsReseau(e) && (await lire('cache', cle))
    if (copie) return copie
    throw e
  }
}
