// Notifications du site installé. Elles arrivent dans la zone de notifications, même site fermé.
import { appeler } from './api'

const octets = (texte) => Uint8Array.from(atob(texte.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const texte = (tampon) => btoa(String.fromCharCode(...new Uint8Array(tampon))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** « absent » : navigateur incapable, ou iPhone dont le site n'est pas sur l'écran d'accueil. */
export const etatNotifications = () => ('PushManager' in window && 'serviceWorker' in navigator && 'Notification' in window ? Notification.permission : 'absent')

// getRegistration, et non ready : ready attendrait sans fin là où il n'y a pas de service (développement).
const abonnementActuel = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription()

async function declarer(abonnement) {
  await appeler('POST', '/me/reminders/browsers', { endpoint: abonnement.endpoint, p256dh: texte(abonnement.getKey('p256dh')), auth: texte(abonnement.getKey('auth')) })
}

export async function abonner(cle) {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Les notifications sont refusées. Autorisez-les pour ce site dans les réglages du navigateur.')
  const service = await navigator.serviceWorker.getRegistration()
  if (!service) throw new Error('Rechargez la page, puis réessayez.')
  await declarer(await service.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(cle) }))
}

/** À chaque ouverture : le navigateur change parfois d'adresse tout seul, et la clé du serveur peut changer. */
export async function entretenirAbonnement(cle) {
  const abonnement = await abonnementActuel()
  if (!abonnement) return
  if (cle && texte(abonnement.options.applicationServerKey) === cle) await declarer(abonnement)
  else await abonnement.unsubscribe()
}

/** Téléphone prêté ou déconnecté : plus aucun rappel du compte précédent. */
export async function desabonner({ prevenir }) {
  const abonnement = await abonnementActuel().catch(() => null)
  if (!abonnement) return
  if (prevenir) await appeler('DELETE', '/me/reminders/browsers', { endpoint: abonnement.endpoint }).catch(() => {}) // sans réseau, l'arrêt local suffit
  await abonnement.unsubscribe()
}
