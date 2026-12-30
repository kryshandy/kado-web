import { useState } from 'react'
import { useNavigate } from 'react-router'
import { appeler } from '../coeur/api'
import { Carte } from '../interface/Carte'
import { Champ, Formulaire, Liste } from '../interface/communs'
import { SECTEURS } from '../interface/formats'
import { useSession } from '../session'

export default function Inscrire() {
  const { actualiser, choisirCommerce } = useSession()
  const aller = useNavigate()
  const [vu, setVu] = useState({ name: '', sector: SECTEURS[0], color: '#016146' })
  const voir = (champ) => (e) => setVu((avant) => ({ ...avant, [champ]: e.target.value }))
  return (
    <main className="seul">
      <div className="pile">
        <div className="pile-s"><h1>Votre commerce</h1><p className="doux">Vous pourrez créer votre règle tout de suite. Kado vérifie votre dossier avant votre premier client.</p></div>
        <Carte commerce={{ ...vu, name: vu.name || 'Votre commerce' }} programme={{ unit: 'STAMPS', value: 2, next: 5, nextReward: 'le cadeau de votre choix' }} />
        <Formulaire libelle="Envoyer mon dossier" envoyer={async (champs) => {
          const id = await appeler('POST', '/merchants', champs, 70_000).then((m) => m.id, (e) => { if (e.code !== 'ALREADY_EXISTS') throw e })
          const profil = await actualiser() // dossier déjà parti lors d'un essai coupé : on ouvre le commerce créé
          const cree = id ?? profil.jobs.find((j) => j.status === 'PENDING')?.merchantId
          if (!cree) throw new Error('Vous avez déjà envoyé un dossier.')
          choisirCommerce(cree)
          aller('/commerce/regles')
        }}>
          <Champ nom="name" libelle="Nom du commerce" required minLength={2} maxLength={100} autoFocus onChange={voir('name')} />
          <Liste nom="sector" libelle="Activité" options={SECTEURS.map((s) => [s, s[0].toUpperCase() + s.slice(1)])} onChange={voir('sector')} />
          <Champ nom="address" libelle="Adresse ou repère" placeholder="Essos, face à la station" maxLength={200} required />
          <Champ nom="color" libelle="Couleur de votre carte" type="color" defaultValue="#016146" onChange={voir('color')} aide="L’activité choisit le motif du papier, cette couleur le teinte." />
        </Formulaire>
      </div>
    </main>
  )
}
