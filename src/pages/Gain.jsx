import { Link } from 'react-router'
import { Carte } from '../interface/Carte'
import { chez, fcfa, nombre, quand } from '../interface/formats'

/** Résultat d'un scan : ce qui est gagné, ou pourquoi rien ne l'est. */
export function Gain({ gain, recommencer }) {
  const { merchant, programs, unlocked, amount, occurredAt, replayed } = gain
  const premier = programs.find((p) => p.gained > 0)
  return (
    <div className="pile">
      <div className="gagne pile centre" role="status">
        {premier ? <p className="plus" style={{ '--n': nombre(premier.gained).length + 1 }}>+{nombre(premier.gained)}</p> : <h1>Achat enregistré</h1>}
        <h2>{premier ? `${{ STAMPS: premier.gained > 1 ? 'tampons' : 'tampon', POINTS: 'points', CUMULATIVE_AMOUNT: 'FCFA comptés' }[premier.unit]} ${chez(merchant.name)}` : 'Cet achat n’atteint pas la règle de ce commerce.'}</h2>
        <p>Achat de {fcfa(amount)}, {quand(occurredAt)}{replayed ? '. Déjà compté : vous n’avez rien perdu.' : ''}</p>
      </div>
      {unlocked.map((c) => <div key={c.id} className="panneau sable ligne entre plie"><div><h2>Cadeau débloqué</h2><p>{c.label}</p></div><Link className="bouton accent mini" to={`/app/cadeaux/${c.id}`}>Voir</Link></div>)}
      {premier && <Carte commerce={merchant} programme={{ text: premier.text, unit: premier.unit, value: premier.after, next: premier.next ?? Math.max(premier.after, 1) }} />}
      <div className="ligne plie"><Link className="bouton large" to={`/app/cartes/${merchant.id}`}>Voir ma carte</Link>{recommencer && <button type="button" className="bouton second large" onClick={recommencer}>Scanner un autre ticket</button>}</div>
    </div>
  )
}

export const TicketGarde = ({ recommencer }) => (
  <div className="panneau sable pile" role="status">
    <h1>Ticket bien gardé</h1>
    <p>Kado est injoignable pour le moment. Votre ticket est enregistré sur cet appareil et sera ajouté tout seul au retour du réseau.</p>
    <p>S’il a été affiché par une caisse sans réseau, vous avez 3 jours. Sinon, 10 minutes.</p>
    <div className="ligne plie"><Link className="bouton" to="/app">Revenir à mes cartes</Link>{recommencer && <button type="button" className="bouton second" onClick={recommencer}>Scanner un autre ticket</button>}</div>
  </div>
)
