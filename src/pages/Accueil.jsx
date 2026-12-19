import { useState } from 'react'
import { Link } from 'react-router'
import { phrase, simuler } from '../coeur/regles'
import { fcfa, unites } from '../interface/formats'
import { Carte } from '../interface/Carte'
import { Icone, Ruban } from '../interface/icones'
import { espaceDe, useSession } from '../session'

const CADEAUX = [['FREE_ITEM', null, 'une coiffure offerte'], ['PERCENT_DISCOUNT', 30, '30 % de réduction'], ['AMOUNT_DISCOUNT', 5000, '5 000 FCFA offerts'], ['GIFT', null, 'un jus offert']]
const OFFRES = [
  ['Gratuit', '0 FCFA', 'pour commencer', ['1 établissement et 1 employé', '1 règle de fidélité active', 'Présence dans l’annuaire', 'Protection contre la fraude']],
  ['Pro', '5 000 FCFA', 'par mois', ['Jusqu’à 5 employés', 'Autant de règles que vous voulez', 'Statistiques et clients absents']],
  ['Business', '15 000 FCFA', 'par mois et par établissement', ['Plusieurs établissements', 'Employés sans limite', 'Lien avec votre logiciel de caisse', 'Assistance prioritaire']],
]

function RegleVivante() {
  const [fois, setFois] = useState(5)
  const [minimum, setMinimum] = useState(5000)
  const [cadeau, setCadeau] = useState(1)
  const [type, value, label] = CADEAUX[cadeau]
  const regle = { counter: { type: 'STAMPS', unit: 'achat' }, conditions: { minAmount: minimum }, limits: {}, cycle: 'RESET', tiers: [{ threshold: fois, reward: { type, value, label } }] }
  const choisir = (poser) => (e) => poser(Number(e.target.value))
  return (
    <section className="bande haute grille">
      <div className="pile">
        <h2 style={{ color: 'var(--vert)' }}>Votre règle tient en une phrase</h2>
        <p className="phrase">
          Après <select aria-label="Nombre d’achats" value={fois} onChange={choisir(setFois)}>{[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n} achats</option>)}</select> d’au
          moins <select aria-label="Montant minimum" value={minimum} onChange={choisir(setMinimum)}>{[1000, 2000, 5000, 12500].map((n) => <option key={n} value={n}>{fcfa(n)}</option>)}</select> le client
          reçoit <select aria-label="Cadeau" value={cadeau} onChange={choisir(setCadeau)}>{CADEAUX.map((c, i) => <option key={c[2]} value={i}>{c[2]}</option>)}</select>
        </p>
        <p className="doux">Touchez un mot pour le changer. La règle est la vôtre, et vous la modifiez quand vous voulez.</p>
      </div>
      <div className="panneau pile">
        <h3>Ce que verra votre client</h3>
        <Carte commerce={{ name: 'Votre commerce', color: '#016146' }} programme={{ text: phrase(regle), unit: 'STAMPS', value: 2, next: fois }} />
        <div>{simuler(regle, [500, 5000, 15000]).map((e) => <p key={e.montant} className="rangee entre"><span>Il dépense {fcfa(e.montant)}</span><b>{e.gain ? unites(e.gain, 'STAMPS') : 'rien, sous le minimum'}</b></p>)}</div>
      </div>
    </section>
  )
}

export default function Accueil() {
  const { moi } = useSession()
  return (
    <>
      <div className="accueil-haut">
        <Ruban />
        <header className="bande ligne entre plie">
          <img src="/kado-logo-sur-vert.svg" alt="Kado" width="130" height="35" />
          <Link className="bouton clair mini" to={moi ? espaceDe(moi) : '/connexion'}>{moi ? 'Ouvrir Kado' : 'Se connecter'}</Link>
        </header>
        <section className="bande heros">
          <div className="pile">
            <h1>Donnez à vos clients une raison de revenir</h1>
            <p style={{ fontSize: 18, maxWidth: '44ch' }}>Vous choisissez la règle et le cadeau. Ils scannent un code après l’achat. Aucun matériel à acheter, un téléphone suffit.</p>
            <div className="ligne plie"><Link className="bouton accent" to="/inscrire">Inscrire mon commerce</Link><Link className="bouton clair" to="/app">Je suis client</Link></div>
          </div>
          <div className="pile-cartes" style={{ gridTemplateColumns: '1fr', gap: 0 }} aria-hidden="true">
            <Carte commerce={{ name: 'Jus Baobab', color: '#B8480F' }} programme={{ text: '100 points = un jus offert', unit: 'POINTS', value: 40, next: 100 }} />
            <div style={{ marginTop: -76 }}><Carte commerce={{ name: 'Salon Élégance', color: '#7A2E5D' }} programme={{ text: 'Après 3 coiffures, la suivante est offerte', unit: 'STAMPS', value: 2, next: 3 }} /></div>
          </div>
        </section>
      </div>
      <main>
        <RegleVivante />
        <section className="nuit"><ol className="bande haute grille" style={{ listStyle: 'none' }}>
          {[['Vous tapez le montant', 'Le client paie comme d’habitude, en espèces ou par Mobile Money. Kado ne touche jamais à l’argent.'], ['Il scanne votre écran', 'Le code ne sert qu’une fois. Pas de réseau ? Il reste valable trois jours.'], ['Ses points arrivent', 'Le cadeau se débloque tout seul quand la règle est atteinte.']].map(([t, d], i) => <li key={t} className="pile-s"><b>{i + 1}</b><h2>{t}</h2><p>{d}</p></li>)}
        </ol></section>
        <section className="bande haute pile">
          <div><h2 style={{ fontSize: 28 }}>Gratuit pour vos clients, toujours</h2><p className="doux">Et gratuit pour vous tant que vous démarrez.</p></div>
          <div className="grille">{OFFRES.map(([nom, prix, rythme, points], i) => (
            <div key={nom} className={`offre ${i === 1 ? 'forte' : ''}`}><h3>{nom}</h3><div><p className="chiffre">{prix}</p><p className="petit">{rythme}</p></div><ul className="pile-s">{points.map((p) => <li key={p} className="ligne"><Icone nom="coche" taille={20} />{p}</li>)}</ul></div>
          ))}</div>
          <div><Link className="bouton" to="/inscrire">Commencer gratuitement</Link></div>
        </section>
      </main>
      <footer className="bande ligne entre plie doux petit"><img src="/kado-logo.svg" alt="" width="104" height="28" /><Link to="/developpeurs">Relier un logiciel de caisse</Link><span>Un produit NgAfrica, Yaoundé</span></footer>
    </>
  )
}
