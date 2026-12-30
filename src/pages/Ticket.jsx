import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { garderTicket, reclamer } from '../coeur/horsligne'
import { lireQr } from '../coeur/signature'
import { useSession } from '../session'
import { Gain, TicketGarde } from './Gain'

/** Adresse ouverte par l'appareil photo. Le jeton est après « # » : aucun serveur web ne le voit passer. */
export default function Ticket() {
  const { moi } = useSession()
  const aller = useNavigate()
  const [qr, setQr] = useState(() => lireQr(window.location.hash))
  const [etat, setEtat] = useState(null)
  useEffect(() => { // un second ticket ouvert dans le même onglet ne recharge pas la page
    const autre = () => { if (window.location.hash.length > 1) { setEtat(null); setQr(lireQr(window.location.hash)) } }
    window.addEventListener('hashchange', autre)
    return () => window.removeEventListener('hashchange', autre)
  }, [])

  useEffect(() => {
    if (moi === undefined || !qr) return
    let parti = false
    const traiter = async () => {
      await garderTicket(qr.jeton, moi?.id) // d'abord gardé : se connecter ou perdre le réseau ne fait rien perdre
      window.history.replaceState(null, '', '/q')
      if (!moi) return aller('/connexion', { state: { retour: '/app' }, replace: true })
      try {
        const gain = await reclamer(qr.jeton, moi.id)
        if (!parti) setEtat({ gain })
      } catch (erreur) {
        if (!parti) setEtat({ erreur })
      }
    }
    traiter()
    return () => { parti = true }
    // moi?.id : une actualisation du profil ne doit pas relancer le scan
  }, [moi === undefined, moi?.id, qr, aller]) // oxlint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="seul"><div>
      {!qr ? <div className="panneau pile"><h1>Ce code n’est pas un ticket Kado</h1><Link className="bouton" to="/ouvrir">Ouvrir Kado</Link></div>
        : etat?.gain ? <Gain gain={etat.gain} />
          : etat?.erreur?.garde ? <TicketGarde sansReseau={qr.type === 'O'} />
            : etat?.erreur ? <div className="panneau pile"><h1>Ticket non ajouté</h1><p>{etat.erreur.message}</p><Link className="bouton" to="/app">Mes cartes</Link></div>
              : <p className="centre" role="status">Nous ajoutons votre ticket…</p>}
    </div></main>
  )
}
