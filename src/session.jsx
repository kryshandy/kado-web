import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { appeler, definirAcces, definirCommerce, horsReseau, renouveler, surDeconnexion } from './coeur/api'
import { bd, ecrire, lire, retirer } from './coeur/base'
import { envoyerTickets, oublierTelephone, preparerTelephone, telephoneDe } from './coeur/horsligne'
import { desabonner } from './coeur/notifications'

const Contexte = createContext(null)
export const useSession = () => useContext(Contexte)

// iPhone ne propose pas l'installation : la page l'explique. Ailleurs, on garde l'invitation du navigateur.
let invitation = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitation = e; window.dispatchEvent(new Event('installable')) })
async function nettoyer() {
  definirAcces(null)
  await (await bd()).clear('cache')
  await retirer('appareils', 'session')
}
export const invitationInstaller = () => invitation

export function Session({ children }) {
  const [moi, setMoi] = useState(undefined) // undefined : on ne sait pas encore ; null : pas connecté
  const [enLigne, setEnLigne] = useState(navigator.onLine)
  const [choisi, setChoisi] = useState(() => localStorage.getItem('commerce'))
  const [annonce, setAnnonce] = useState(null)
  const commerce = moi?.jobs.find((j) => j.merchantId === choisi) ?? moi?.jobs[0] ?? null
  definirCommerce(commerce?.merchantId)

  const annoncer = useCallback((texte, action) => setAnnonce(texte ? { texte, action, cle: Date.now() } : null), [])
  const oublier = useCallback(async () => {
    await desabonner({ prevenir: false })
    await nettoyer()
    setMoi(null)
  }, [])

  /** Après chaque retour du réseau : profil à jour, téléphone prêt pour le hors ligne, tickets gardés réclamés. */
  const actualiser = useCallback(async () => {
    const profil = await appeler('GET', '/me')
    await ecrire('appareils', profil, 'session')
    setMoi(profil)
    const telephone = await telephoneDe(profil.id)
    if (telephone) {
      const connus = await appeler('GET', '/me/devices')
      if (connus.find((d) => d.id === telephone.id)?.revokedAt !== null) await oublierTelephone(profil.id)
    }
    await preparerTelephone(profil.id)
    const bilans = await envoyerTickets(profil.id)
    if (bilans.length) window.dispatchEvent(new Event('cartes')) // les écrans ouverts relisent les cartes
    const gagnes = bilans.filter((b) => b.gain).length
    if (gagnes) annoncer(gagnes > 1 ? `${gagnes} tickets gardés ont été ajoutés à vos cartes.` : `Votre ticket de ${bilans.find((b) => b.gain).gain.merchant.name} est ajouté.`)
    else if (bilans.length) annoncer(bilans[0].erreur.message)
    return profil
  }, [annoncer])

  useEffect(() => {
    surDeconnexion(oublier)
    const demarrer = async () => {
      const connu = await lire('appareils', 'session')
      if (connu) setMoi(connu) // ouverture immédiate, même sans réseau
      try {
        await renouveler()
        await actualiser()
      } catch (e) {
        if (!horsReseau(e) && e.code === 'UNAUTHENTICATED') await oublier()
        else if (!connu) setMoi(null)
      }
    }
    demarrer()
    const revient = () => { setEnLigne(true); lire('appareils', 'session').then((s) => s && actualiser()).catch(() => {}) }
    const part = () => setEnLigne(false)
    window.addEventListener('online', revient)
    window.addEventListener('offline', part)
    return () => { window.removeEventListener('online', revient); window.removeEventListener('offline', part) }
  }, [actualiser, oublier])

  useEffect(() => {
    if (!annonce) return
    const fin = setTimeout(() => setAnnonce(null), annonce.action ? 12_000 : 6000)
    return () => clearTimeout(fin)
  }, [annonce])

  const valeur = useMemo(() => ({
    moi, enLigne, commerce, annoncer, actualiser, oublier,
    choisirCommerce: (id) => { localStorage.setItem('commerce', id); definirCommerce(id); setChoisi(id) },
    connecter: async ({ access, isNew }) => {
      definirAcces(access)
      return { profil: await actualiser(), nouveau: isNew }
    },
    // Page rechargée : rien de ce compte ne reste en mémoire, et le suivant arrive dans son propre espace.
    quitter: async (vers = '/ouvrir') => { await desabonner({ prevenir: true }); await appeler('POST', '/auth/logout', {}); await nettoyer(); window.location.replace(vers) },
  }), [moi, enLigne, commerce, annoncer, actualiser, oublier])

  return (
    <Contexte value={valeur}>
      {children}
      {annonce && <div className="annonce" role="status" key={annonce.cle}>{annonce.texte}{annonce.action && <button type="button" onClick={annonce.action[1]}>{annonce.action[0]}</button>}</div>}
    </Contexte>
  )
}

export const espaceDe = (moi) => (moi.adminRole ? '/admin' : !moi.jobs.length ? '/app' : moi.jobs[0].role === 'CASHIER' ? '/caisse' : moi.jobs[0].role === 'SUPERVISOR' ? '/commerce/operations' : '/commerce')
