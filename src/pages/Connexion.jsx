import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { appeler } from '../coeur/api'
import { Bouton, Champ, Formulaire } from '../interface/communs'
import { Bouquet } from '../interface/Bouquet'
import { espaceDe, useSession } from '../session'

const CLIENT = {
  titre: 'Votre numéro de téléphone', aide: 'Nous vous envoyons un code par SMS. Pas de mot de passe à retenir.', demander: (d) => appeler('POST', '/auth/code', d), entrer: (d) => appeler('POST', '/auth/login', d), champ: 'phone',
  recu: 'Entrez le code reçu par SMS', envoye: (t) => `Envoyé au ${t}.`, modifier: 'Modifier le numéro',
  note: <>En continuant, vous créez un compte si vous n’en avez pas. Les boutiques ne voient ni votre nom ni votre numéro, sauf si vous le décidez.</>,
  saisie: { libelle: 'Numéro', type: 'tel', autoComplete: 'tel-national', inputMode: 'tel', placeholder: '6 91 23 45 67' },
}
const EQUIPE = {
  titre: 'Espace de l’équipe Kado', aide: 'Nous vous envoyons un code à votre adresse e-mail.', demander: (d) => appeler('POST', '/auth/team/code', d), entrer: (d) => appeler('POST', '/auth/team/login', d), champ: 'email',
  recu: 'Entrez le code reçu par e-mail', envoye: (a) => `Si ${a} appartient à l’équipe, le code arrive dans la minute. Regardez aussi les courriers indésirables.`, modifier: 'Modifier l’adresse',
  note: <>Réservé à l’équipe Kado. La session se ferme au bout de 12 heures. Vous êtes client ou commerçant ? <a href="/connexion">Entrez avec votre numéro</a>.</>,
  saisie: { libelle: 'Adresse e-mail', type: 'email', autoComplete: 'email' },
}

export default function Connexion({ equipe }) {
  const { moi, connecter, annoncer } = useSession()
  const { state } = useLocation()
  const aller = useNavigate()
  const [destinataire, setDestinataire] = useState(null)
  const [attente, setAttente] = useState(0) // secondes avant de pouvoir redemander un code
  const entree = useRef(null) // un code ne sert qu'une fois : accepté, on ne le renvoie pas si la suite est coupée
  const t = equipe ? EQUIPE : CLIENT
  useEffect(() => {
    if (attente <= 0) return
    const m = setTimeout(() => setAttente(attente - 1), 1000)
    return () => clearTimeout(m)
  }, [attente])
  // Un membre de l'équipe déjà entré avec son numéro doit encore prouver son adresse.
  if (moi && !destinataire && (!equipe || moi.adminRole)) return <Navigate to={state?.retour ?? espaceDe(moi)} replace />

  return (
    <main className="seul">
      <div className="pile">
        <a href="/"><img src="/kado-logo.svg" alt="Kado, accueil" width="130" height="35" /></a>
        {!destinataire ? (
          <>
            {!equipe && <><Bouquet /><p className="accroche">Vos cartes de fidélité, au même endroit</p></>}
            <div className="pile-s"><h1>{t.titre}</h1><p className="doux">{t.aide}</p></div>
            <Formulaire key="adresse" libelle="Recevoir le code" envoyer={async (saisi) => { await t.demander(saisi); setDestinataire(saisi[t.champ]); setAttente(45) }}>
              <Champ key={t.champ} nom={t.champ} {...t.saisie} required autoFocus />
            </Formulaire>
            <p className="petit doux">{t.note}</p>
          </>
        ) : (
          <>
            <div className="pile-s"><h1>{t.recu}</h1><p className="doux">{t.envoye(destinataire)}</p></div>
            <Formulaire key="code" libelle="Me connecter" envoyer={async ({ code }) => {
              entree.current ??= await t.entrer({ [t.champ]: destinataire, code })
              const { profil } = await connecter(entree.current)
              aller(state?.retour ?? espaceDe(profil), { replace: true })
            }}>
              <Champ nom="code" libelle="Code à 6 chiffres" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
            </Formulaire>
            <Bouton genre="second" disabled={attente > 0} onClick={async () => { await t.demander({ [t.champ]: destinataire }); setAttente(45); annoncer('Un nouveau code est parti.') }}>{attente > 0 ? `Rien reçu ? Nouveau code dans ${attente} s` : 'Recevoir un nouveau code'}</Bouton>
            <button type="button" className="bouton second" onClick={() => { entree.current = null; setDestinataire(null) }}>{t.modifier}</button>
          </>
        )}
      </div>
    </main>
  )
}
