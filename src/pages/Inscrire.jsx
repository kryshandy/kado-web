import { useNavigate } from 'react-router'
import { appeler } from '../coeur/api'
import { Champ, Formulaire, Liste } from '../interface/communs'
import { SECTEURS } from '../interface/formats'
import { useSession } from '../session'

export default function Inscrire() {
  const { actualiser, choisirCommerce } = useSession()
  const aller = useNavigate()
  return (
    <main className="seul">
      <div className="pile">
        <div className="pile-s"><h1>Votre commerce</h1><p className="doux">Vous pourrez créer votre règle tout de suite. Kado vérifie votre dossier avant votre premier client.</p></div>
        <Formulaire libelle="Envoyer mon dossier" envoyer={async (champs) => {
          const { id } = await appeler('POST', '/merchants', champs)
          await actualiser()
          choisirCommerce(id)
          aller('/commerce/regles')
        }}>
          <Champ nom="name" libelle="Nom du commerce" required minLength={2} maxLength={100} autoFocus />
          <Liste nom="sector" libelle="Activité" options={SECTEURS.map((s) => [s, s[0].toUpperCase() + s.slice(1)])} />
          <Champ nom="address" libelle="Adresse ou repère" placeholder="Essos, face à la station" maxLength={200} required />
          <Champ nom="color" libelle="Couleur de votre carte" type="color" defaultValue="#016146" />
        </Formulaire>
      </div>
    </main>
  )
}
