import { useState } from 'react'
import { appeler } from '../../coeur/api'
import { lirePosition, maPosition } from '../../coeur/position'
import { Bouton, Champ, Fenetre, Formulaire } from '../../interface/communs'
import { Icone } from '../../interface/icones'

/** Nom, repère et position d'un établissement. La position sert à « Autour de moi » et aux alertes de passage. */
export function FicheMagasin({ magasin, fermer, enregistre }) {
  const [point, setPoint] = useState(magasin?.latitude != null ? [magasin.latitude, magasin.longitude] : null)
  const [precision, setPrecision] = useState(null)
  const [erreur, setErreur] = useState('')
  const ici = async () => {
    setErreur('')
    try {
      const p = await maPosition({ enableHighAccuracy: true, maximumAge: 0 })
      setPoint(p.point.map((n) => Number(n.toFixed(6))))
      setPrecision(Math.round(p.precision))
    } catch (e) { setErreur(e.message) }
  }
  const coller = ({ target: { value } }) => {
    const lu = lirePosition(value)
    if (lu) { setPoint(lu); setPrecision(null) }
    setErreur(!value || lu ? '' : 'Position non reconnue. Ouvrez un lien court, puis copiez l’adresse complète.')
  }
  const envoyer = async ({ name, address, phone, hours }) => {
    const corps = { name, address, phone, hours, latitude: point?.[0] ?? null, longitude: point?.[1] ?? null }
    await (magasin ? appeler('PATCH', `/merchant/stores/${magasin.id}`, corps) : appeler('POST', '/merchant/stores', corps))
    await enregistre()
    fermer()
  }
  return (
    <Fenetre titre={magasin ? magasin.name : 'Nouvel établissement'} fermer={fermer}>
      <Formulaire libelle={magasin ? 'Enregistrer' : 'Ajouter'} envoyer={envoyer}>
        <Champ nom="name" libelle="Nom" placeholder="Bastos" required maxLength={100} defaultValue={magasin?.name} />
        <Champ nom="address" libelle="Adresse ou repère" maxLength={200} defaultValue={magasin?.address} />
        <Champ nom="phone" libelle="Téléphone du magasin" type="tel" placeholder="6 91 23 45 67" maxLength={20} defaultValue={magasin?.phone} aide="Facultatif. Vos clients pourront appeler depuis Kado." />
        <Champ nom="hours" libelle="Horaires" placeholder="Lundi à samedi, 8 h à 19 h" maxLength={120} defaultValue={magasin?.hours} />
        <div className="pile-s"><b>Position</b>
          {point ? <div className="panneau menthe pile-s"><p className="ligne"><Icone nom="repere" />{point[0]}, {point[1]}</p>{precision !== null && <p className="petit">À {precision} m près.{precision > 100 && ' Réessayez dehors pour être plus précis.'}</p>}
            <div className="ligne plie"><a className="bouton second mini" href={`https://www.google.com/maps/search/?api=1&query=${point.join(',')}`} target="_blank" rel="noreferrer">Vérifier sur la carte</a><button type="button" className="bouton second mini" onClick={() => setPoint(null)}>Retirer</button></div></div>
            : <p className="petit doux">Sans position, vos clients ne vous trouvent pas dans « Autour de moi » et ne sont pas prévenus en passant.</p>}
          <div><Bouton genre="second" onClick={ici}><Icone nom="repere" />Je suis dans le magasin</Bouton></div>
          <label className="champ">Ou collez une position ou un lien Google Maps<input placeholder="3.871, 11.541" onChange={coller} /></label>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
        </div>
      </Formulaire>
    </Fenetre>
  )
}
