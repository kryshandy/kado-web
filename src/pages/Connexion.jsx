import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { appeler } from '../coeur/api'
import { Champ, Formulaire } from '../interface/communs'
import { espaceDe, useSession } from '../session'

export default function Connexion() {
  const { moi, connecter } = useSession()
  const { state } = useLocation()
  const aller = useNavigate()
  const [telephone, setTelephone] = useState(null)
  if (moi && !telephone) return <Navigate to={state?.retour ?? espaceDe(moi)} replace />

  return (
    <main className="seul">
      <div className="pile">
        <a href="/"><img src="/kado-logo.svg" alt="Kado, accueil" width="130" height="35" /></a>
        {!telephone ? (
          <>
            <div className="pile-s"><h1>Votre numéro de téléphone</h1><p className="doux">Nous vous envoyons un code par SMS. Pas de mot de passe à retenir.</p></div>
            <Formulaire key="numero" libelle="Recevoir le code" envoyer={async ({ phone }) => { await appeler('POST', '/auth/code', { phone }); setTelephone(phone) }}>
              <Champ nom="phone" libelle="Numéro" type="tel" autoComplete="tel-national" inputMode="tel" placeholder="6 91 23 45 67" required autoFocus />
            </Formulaire>
            <p className="petit doux">En continuant, vous créez un compte si vous n’en avez pas. Les boutiques ne voient ni votre nom ni votre numéro, sauf si vous le décidez.</p>
          </>
        ) : (
          <>
            <div className="pile-s"><h1>Entrez le code reçu par SMS</h1><p className="doux">Envoyé au {telephone}.</p></div>
            <Formulaire key="code" libelle="Me connecter" envoyer={async ({ code }) => {
              const { profil } = await connecter(telephone, code)
              aller(state?.retour ?? espaceDe(profil), { replace: true })
            }}>
              <Champ nom="code" libelle="Code à 6 chiffres" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
            </Formulaire>
            <button type="button" className="bouton second" onClick={() => setTelephone(null)}>Modifier le numéro</button>
          </>
        )}
      </div>
    </main>
  )
}
