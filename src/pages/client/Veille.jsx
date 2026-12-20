import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { envoyerActivite, noter } from '../../coeur/activite'
import { lireAvecCopie } from '../../coeur/api'
import { entretenirAbonnement } from '../../coeur/notifications'
import { ecrireDistance, maPosition, messagePassage, plusProche } from '../../coeur/position'
import { Icone } from '../../interface/icones'
import { useSession } from '../../session'

const PRES = 300 // mètres

const dejaPermise = async () => (await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null))?.state === 'granted'

/** À l'ouverture : rappel touché, activité, et boutique toute proche si le client l'a demandé. Ne demande jamais de permission. */
export function Veille() {
  const { moi } = useSession()
  const { pathname, search } = useLocation()
  const aller = useNavigate()
  const [proche, setProche] = useState(null)

  useEffect(() => {
    const message = (e) => e.data?.rappel?.startsWith('/app') && aller(e.data.rappel)
    navigator.serviceWorker?.addEventListener('message', message)
    return () => navigator.serviceWorker?.removeEventListener('message', message)
  }, [aller])

  useEffect(() => {
    const boutique = new URLSearchParams(search).get('rappel')
    if (boutique === null) return
    aller(pathname, { replace: true })
    const suivre = async () => {
      const { donnees } = await lireAvecCopie('/me/reminders', moi.id)
      if (!donnees.activity) return
      await noter(moi.id, 'REMINDER_OPENED', boutique || null)
      await envoyerActivite(moi.id)
    }
    suivre().catch(() => {})
  }, [search, pathname, aller, moi.id])

  useEffect(() => {
    let parti = false
    const ouvrir = async () => {
      const { donnees: reglages } = await lireAvecCopie('/me/reminders', moi.id)
      if (reglages.activity) {
        await noter(moi.id, 'APP_OPENED')
        await envoyerActivite(moi.id)
      }
      await entretenirAbonnement(reglages.pushKey).catch(() => {})
      if (!reglages.nearby || !(await dejaPermise())) return
      const [{ point }, { donnees: cartes }] = await Promise.all([maPosition(), lireAvecCopie('/me/cards', moi.id)])
      const ici = cartes.map((carte) => ({ carte, magasin: plusProche(carte.stores, point), message: messagePassage(carte) }))
        .filter((c) => c.message && c.magasin?.metres <= PRES).sort((a, b) => a.magasin.metres - b.magasin.metres)[0]
      if (ici && !parti) setProche(ici)
    }
    ouvrir().catch(() => {}) // rien ici n'est indispensable : l'application s'ouvre quand même
    return () => { parti = true }
  }, [moi.id])

  if (!proche) return null
  return (
    <div className="panneau menthe ligne plie" role="status" style={{ marginBottom: 16 }}><Icone nom="repere" />
      <Link className="large" style={{ color: 'inherit', textDecoration: 'none' }} to={`/app/cartes/${proche.carte.merchant.id}`} onClick={() => setProche(null)}><b>{proche.message.title}</b><br />{proche.message.body} À {ecrireDistance(proche.magasin.metres)}.</Link>
      <button type="button" className="bouton second mini" onClick={() => setProche(null)}>Fermer</button>
    </div>
  )
}
