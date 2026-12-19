import { unites } from '../interface/formats'

/** Distance à vol d'oiseau, en mètres. Calculée ici : la position du client ne part jamais vers le serveur. */
export function distance([la1, lo1], [la2, lo2]) {
  const rad = Math.PI / 180
  const a = Math.sin(((la2 - la1) * rad) / 2) ** 2 + Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(((lo2 - lo1) * rad) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a))
}
export const ecrireDistance = (m) => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0).replace('.', ',')} km`)

/** Le magasin le plus proche parmi ceux qui ont une position, avec sa distance. */
export function plusProche(magasins, ici) {
  const places = magasins.filter((s) => s.latitude != null).map((s) => ({ ...s, metres: ici && distance(ici, [s.latitude, s.longitude]) }))
  return places.sort((a, b) => a.metres - b.metres)[0]
}

const REFUS = {
  1: 'La position est refusée. Autorisez-la pour ce site dans les réglages du navigateur.',
  2: 'Position introuvable. Activez la localisation du téléphone et réessayez.',
  3: 'La position met trop de temps à arriver. Réessayez dehors.',
}
export const maPosition = (options) => new Promise((ok, non) => {
  if (!navigator.geolocation) { non(new Error('Ce navigateur ne donne pas la position.')); return }
  navigator.geolocation.getCurrentPosition(({ coords: c }) => ok({ point: [c.latitude, c.longitude], precision: c.accuracy }), (e) => non(new Error(REFUS[e.code] ?? REFUS[2])),
    { timeout: 20_000, maximumAge: 60_000, ...options })
})

/** « 3.871, 11.541 » ou un lien Google Maps complet. Rend null si rien n'est reconnu. */
export function lirePosition(texte) {
  const nombre = '(-?\\d{1,3}[.]\\d+)'
  const formes = [`!3d${nombre}!4d${nombre}`, `[?&](?:q|query|ll|destination)=${nombre}(?:,|%2C)\\+?${nombre}`, `@${nombre},${nombre}`, `^\\s*${nombre}\\s*[,; ]\\s*${nombre}\\s*$`]
  for (const f of formes) {
    const m = texte.match(new RegExp(f, 'i'))
    if (m) return [Number(m[1]), Number(m[2])]
  }
  return null
}
export const itineraire = (s) => `https://www.google.com/maps/dir/?api=1&destination=${s.latitude},${s.longitude}`

/** Ce qu'on dit en passant près d'une boutique, ou null s'il n'y a rien d'utile. Mêmes exemples que le mobile : contrats/passages.json */
export function messagePassage(carte) {
  if (!carte.reminders || carte.merchant.status !== 'ACTIVE') return null
  const title = `Vous êtes à côté de ${carte.merchant.name}`
  const cadeau = [...carte.rewards].sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt))[0]
  if (cadeau) return { title, body: `${cadeau.label[0].toUpperCase()}${cadeau.label.slice(1)} vous attend.` }
  const p = carte.programs.filter((x) => x.next / 2 <= x.value && x.value < x.next).sort((a, b) => b.value / b.next - a.value / a.next)[0]
  return p ? { title, body: `Encore ${unites(p.next - p.value, p.unit)} pour votre cadeau.` } : null
}
