// Jetons des QR, chiffrés puis signés par l'appareil. Format partagé : contrats/ticket-hors-ligne.json
const ALGO = { name: 'ECDSA', namedCurve: 'P-256' }
const SIGNATURE = { name: 'ECDSA', hash: 'SHA-256' }
const texte = new TextEncoder()
const coller = (...morceaux) => new Uint8Array(morceaux.flatMap((m) => [...new Uint8Array(m)]))

export const base64url = (octets) => btoa(String.fromCharCode(...new Uint8Array(octets))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
export const octets = (b64) => Uint8Array.from(atob(b64.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))

export async function creerCles() {
  // false : la clé privée ne peut pas être extraite du navigateur, même par cette page.
  const { privateKey, publicKey } = await crypto.subtle.generateKey(ALGO, false, ['sign', 'verify'])
  return { prive: privateKey, publique: base64url(await crypto.subtle.exportKey('raw', publicKey)) }
}
export const cleDeChiffrement = (b64) => crypto.subtle.importKey('raw', octets(b64), 'AES-GCM', false, ['encrypt'])

/** type : O (vente de la caisse) ou C (code du client). */
export async function sceller(type, contenu, { id, prive, chiffre }) {
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const json = JSON.stringify(contenu)
  // Longueur arrondie : la taille du QR ne trahit pas le montant.
  const clair = texte.encode(json.padEnd(Math.ceil(json.length / 32) * 32))
  const boite = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: texte.encode(`KADO2|${type}`) }, chiffre, clair)
  const corps = `${type}2.${base64url(coller(octets(id), nonce, boite))}`
  return `${corps}.${base64url(await crypto.subtle.sign(SIGNATURE, prive, texte.encode(`KADO|${corps}`)))}`
}

/** Lit un QR : adresse « …/q#jeton » ou jeton seul. Ne vérifie rien : seul le serveur décide. */
export function lireQr(contenu) {
  const jeton = String(contenu).split('#').pop().trim()
  return /^([TR]2\.[\w-]+|[OC]2\.[\w-]+\.[\w-]+)$/.test(jeton) ? { type: jeton[0], jeton } : null
}
