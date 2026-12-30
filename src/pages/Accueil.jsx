import { useState } from 'react'
import { Link } from 'react-router'
import { phrase, simuler } from '../coeur/regles'
import { SECTEURS, fcfa, phrase as majuscule, unites } from '../interface/formats'
import { Carte, Deballage } from '../interface/Carte'
import { Choisir } from '../interface/communs'
import { Icone } from '../interface/icones'
import { Noeud, Papier, Progression, Vignette } from '../interface/papier'
import { espaceDe, useSession } from '../session'

const CADEAUX = [['FREE_ITEM', null, 'une coiffure offerte'], ['PERCENT_DISCOUNT', 30, '30 % de réduction'], ['AMOUNT_DISCOUNT', 5000, '5 000 FCFA offerts'], ['GIFT', null, 'un jus offert']]
const COULEURS = { supermarché: '#016146', coiffure: '#7B2D5F', restaurant: '#8A2B20', pharmacie: '#1F4E79', boissons: '#B8480F', boutique: '#5B4A9E', autre: '#7A4B00' }
const SALON = { name: 'Salon Élégance', sector: 'coiffure', color: '#7B2D5F' }
const HEROS = [
  [{ name: 'Marché Horizon', sector: 'supermarché', color: '#016146' }, { unit: 'STAMPS', value: 2, next: 5, nextReward: '30 % de réduction' }],
  [{ name: 'Jus Baobab', sector: 'boissons', color: '#B8480F' }, { unit: 'POINTS', value: 75, next: 100, nextReward: 'un jus de 1 litre' }],
  [SALON, { unit: 'STAMPS', value: 4, next: 5, nextReward: 'une coiffure offerte' }],
]
const OFFRES = [
  ['Gratuit', '0 FCFA', 'pour commencer', ['1 établissement et 1 employé', '1 règle de fidélité active', 'Présence dans l’annuaire', 'Protection contre la fraude']],
  ['Pro', '5 000 FCFA', 'par mois', ['Jusqu’à 5 employés', 'Autant de règles que vous voulez', 'Statistiques et clients absents']],
  ['Business', '15 000 FCFA', 'par mois et par établissement', ['Plusieurs établissements', 'Employés sans limite', 'Lien avec votre logiciel de caisse', 'Assistance prioritaire']],
]

function RegleVivante() {
  const [fois, setFois] = useState(5)
  const [minimum, setMinimum] = useState(5000)
  const [cadeau, setCadeau] = useState(1)
  const [metier, setMetier] = useState('supermarché')
  const [type, value, label] = CADEAUX[cadeau]
  const regle = { counter: { type: 'STAMPS', unit: 'achat' }, conditions: { minAmount: minimum }, limits: {}, cycle: 'RESET', tiers: [{ threshold: fois, reward: { type, value, label } }] }
  const choisir = (poser) => (e) => poser(Number(e.target.value))
  return (
    <section className="bande haute grille">
      <div className="pile">
        <h2 style={{ color: 'var(--vert)' }}>Votre règle tient en une phrase</h2>
        <p className="phrase">
          Après <Choisir aria-label="Nombre d’achats" value={fois} onChange={choisir(setFois)}>{[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n} achats</option>)}</Choisir> d’au
          moins <Choisir aria-label="Montant minimum" value={minimum} onChange={choisir(setMinimum)}>{[1000, 2000, 5000, 12500].map((n) => <option key={n} value={n}>{fcfa(n)}</option>)}</Choisir> le client
          reçoit <Choisir aria-label="Cadeau" value={cadeau} onChange={choisir(setCadeau)}>{CADEAUX.map((c, i) => <option key={c[2]} value={i}>{c[2]}</option>)}</Choisir>
        </p>
        <p className="doux">Touchez un mot pour le changer. La règle est la vôtre, et vous la modifiez quand vous voulez.</p>
        <fieldset className="metiers"><legend>Votre métier choisit le papier de la carte</legend>{SECTEURS.map((s) => <label key={s}><input type="radio" name="metier" checked={metier === s} onChange={() => setMetier(s)} /><Vignette commerce={{ sector: s, color: COULEURS[s] }} taille={52} /><span>{majuscule(s)}</span></label>)}</fieldset>
      </div>
      <div className="panneau pile">
        <h3>Ce que verra votre client</h3>
        <Carte commerce={{ name: 'Votre commerce', sector: metier, color: COULEURS[metier] }} programme={{ text: phrase(regle), nextReward: label, unit: 'STAMPS', value: 2, next: fois }} />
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
          <div className="empilees" aria-hidden="true">
            {HEROS.map(([c, p]) => <Carte key={c.name} commerce={c} programme={p} />)}
          </div>
        </section>
        <div className="lisiere" aria-hidden="true"><Papier commerce={{ sector: 'supermarché', color: '#016146' }} /><i /><Noeud taille={112} contour="#06281e" /></div>
      </div>
      <main>
        <RegleVivante />
        <section className="nuit"><ol className="bande haute grille" style={{ listStyle: 'none' }}>
          {[['Vous tapez le montant', 'Le client paie comme d’habitude, en espèces ou par Mobile Money. Kado ne touche jamais à l’argent.'], ['Il scanne votre écran', 'Le code ne sert qu’une fois. Pas de réseau ? Il reste valable trois jours.'], ['Ses points arrivent', 'Le cadeau se débloque tout seul quand la règle est atteinte.']].map(([t, d], i) => <li key={t} className="pile-s"><b>{i + 1}</b><h2>{t}</h2><p>{d}</p></li>)}
        </ol></section>
        <section className="bande haute heros">
          <div className="pile">
            <h2 className="grand">Le jour du cadeau, on ouvre un vrai paquet</h2>
            <p className="ample">Quand la règle est atteinte, le cadeau arrive emballé au papier de votre commerce. Le client le déballe, puis l’utilise à votre caisse. Il ne sert qu’une fois.</p>
          </div>
          <Deballage commerce={SALON}><Progression unite="STAMPS" valeur={5} sur={5} /><h3>Une coiffure offerte</h3><p>Chez Salon Élégance</p></Deballage>
        </section>
        <section className="bande haute heros inverse">
          <ul className="annuaire">{HEROS.map(([c], i) => <li key={c.name}><Vignette commerce={c} /><span><b>{c.name}</b><br /><span className="petit doux">{majuscule(c.sector)}, {['Essos', 'Mvog-Ada', 'Bastos'][i]}</span></span></li>)}</ul>
          <div className="pile">
            <h2 className="grand">Vos futurs clients vous trouvent</h2>
            <p className="ample">Dans « Découvrir », tous les clients de Kado voient votre commerce sur le plan, même ceux qui ne sont jamais venus. Votre cadeau, vos horaires et votre téléphone y sont.</p>
            <p className="doux">Leur position reste sur leur téléphone. Vous ne la voyez pas, et nous non plus.</p>
          </div>
        </section>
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
