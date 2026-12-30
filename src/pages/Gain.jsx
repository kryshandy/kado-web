import { useState } from 'react'
import { Link } from 'react-router'
import { Carte, Deballage } from '../interface/Carte'
import { chez, fcfa, jour, phrase, quand, souder, unites } from '../interface/formats'
import { Progression } from '../interface/papier'

const ajoute = (p) => (p.unit === 'CUMULATIVE_AMOUNT' ? `${fcfa(p.gained)} comptés` : p.unit === 'STAMPS' && p.gained === 1 ? 'Tampon ajouté' : `${unites(p.gained, p.unit)} ajouté${p.gained > 1 ? 's' : ''}`)

/** Résultat d'un scan : la carte se remplit sous les yeux du client, ou dit pourquoi rien n'est gagné. */
export function Gain({ gain, recommencer }) {
  const { merchant, programs, unlocked, amount, occurredAt, replayed } = gain
  const [ouvert, setOuvert] = useState(null)
  const p = programs.find((x) => x.completed) ?? programs.find((x) => x.gained > 0)
  // Carte complétée puis repartie de zéro : on montre d'abord le paquet plein.
  const complet = Boolean(p?.completed)
  const montre = complet ? p.completed : p?.after
  if (ouvert) return (
    <Deballage commerce={merchant}>
      <Progression unite="STAMPS" valeur={5} sur={5} />
      <h1>{souder(phrase(ouvert.label))}</h1>
      <p>{phrase(chez(merchant.name))}, jusqu’au {jour(ouvert.expiresAt)}.</p>
      <Link className="bouton accent" to={`/app/cadeaux/${ouvert.id}`}>Utiliser maintenant</Link>
      <button type="button" className="bouton clair" onClick={() => setOuvert(null)}>Le garder pour plus tard</button>
    </Deballage>
  )
  return (
    <div className="pile">
      <div role="status"><h1>{p ? ajoute(p) : 'Achat enregistré'}</h1><p><b>{p ? phrase(chez(merchant.name)) : 'Cet achat n’atteint pas la règle de ce commerce.'}</b></p>
        {programs.filter((x) => x !== p && x.gained > 0).map((x) => <p key={x.name + x.text}><b>{ajoute(x)}</b>, {x.name}</p>)}
        <p className="doux">Achat de {fcfa(amount)}, {quand(occurredAt)}{replayed ? '. Déjà compté : vous n’avez rien perdu.' : ''}</p></div>
      {p && <Carte commerce={merchant} programme={{ ...p, value: montre, next: complet ? montre : p.next ?? Math.max(montre, 1), nextReward: complet ? `${unlocked.length} cadeaux gagnés` : p.nextReward }} depuis={Math.max(0, montre - p.gained)} pret={complet} cadeau={complet && unlocked.length === 1 ? unlocked[0] : null} />}
      {unlocked.map((c) => <button key={c.id} type="button" className="bouton accent" onClick={() => setOuvert(c)}>{unlocked.length > 1 ? `Ouvrir : ${c.label}` : 'Ouvrir mon cadeau'}</button>)}
      <div className="ligne plie"><Link className="bouton second large" to={`/app/cartes/${merchant.id}`}>Voir ma carte</Link>{recommencer && <button type="button" className="bouton second large" onClick={recommencer}>Scanner un autre ticket</button>}</div>
    </div>
  )
}

/** Aucun point n'est promis : le serveur n'a pas encore vu ce ticket. Le délai dépend de la caisse qui l'a créé. */
export const TicketGarde = ({ sansReseau, recommencer }) => (
  <div className="panneau sable pile" role="status">
    <h1>Ticket gardé, pas encore compté</h1>
    <p>{sansReseau ? 'Retrouvez du réseau dans les 3 jours après l’achat. Kado vérifiera alors votre ticket.' : 'Il est valable 10 minutes. Ensuite, demandez un nouveau code à la caisse.'}</p>
    <div className="ligne plie"><Link className="bouton" to="/app">Revenir à mes cartes</Link>{recommencer && <button type="button" className="bouton second" onClick={recommencer}>Scanner un autre ticket</button>}</div>
  </div>
)
