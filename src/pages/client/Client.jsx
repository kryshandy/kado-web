import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router'
import { appeler, horsReseau } from '../../coeur/api'
import { codeClient, garderTicket, oublierTicket, telephoneDe, ticketsGardes } from '../../coeur/horsligne'
import { ecrireDistance, itineraire, maPosition, plusProche } from '../../coeur/position'
import { Carte } from '../../interface/Carte'
import { Bouton, Champ, Etiquette, Formulaire, Lecture, Page, Qr, Vide, useLecture } from '../../interface/communs'
import { Coque } from '../../interface/Coque'
import { fcfa, jour, quand, unites } from '../../interface/formats'
import { Icone } from '../../interface/icones'
import { Scanner } from '../../interface/Scanner'
import { useSession } from '../../session'
import { Gain, TicketGarde } from '../Gain'
import { Partage, Partages, Profil } from './Profil'
import { Rappels } from './Rappels'
import { Veille } from './Veille'

const LIENS = [
  { vers: '/app', nom: 'Cartes', icone: 'cartes', exact: true },
  { vers: '/app/decouvrir', nom: 'Découvrir', icone: 'boutique' },
  { vers: '/app/scanner', nom: 'Scanner', icone: 'scanner', fort: true },
  { vers: '/app/cadeaux', nom: 'Cadeaux', icone: 'cadeau' },
  { vers: '/app/profil', nom: 'Profil', icone: 'profil' },
]

export default function Client() {
  return (
    <Coque espace="app" liens={LIENS} genre="client">
      <Veille />
      <Routes>
        <Route index element={<Cartes />} />
        <Route path="cartes/:id" element={<Detail />} />
        <Route path="cartes/:id/partage" element={<Partage />} />
        <Route path="scanner" element={<Scan />} />
        <Route path="code" element={<MonCode />} />
        <Route path="cadeaux" element={<Cadeaux />} />
        <Route path="cadeaux/:id" element={<Cadeau />} />
        <Route path="decouvrir" element={<Decouvrir />} />
        <Route path="recu/:magasin" element={<Recu />} />
        <Route path="profil" element={<Profil />} />
        <Route path="rappels" element={<Rappels />} />
        <Route path="partages" element={<Partages />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </Coque>
  )
}

const cadeauxDe = (cartes) => cartes.flatMap((c) => c.rewards.map((r) => ({ ...r, commerce: c.merchant })))

function Cartes() {
  const { moi } = useSession()
  const lecture = useLecture('/me/cards')
  const [gardes, setGardes] = useState(0)
  useEffect(() => { ticketsGardes(moi.id).then((t) => setGardes(t.length)) }, [moi, lecture.donnees])
  return (
    <Page titre="Mes cartes" sous={moi.firstName ? `Bonjour ${moi.firstName}` : 'Bonjour'} action={<Link className="bouton second mini" to="code"><Icone nom="qr" />Mon code</Link>}>
      {gardes > 0 && <p className="panneau sable ligne"><Icone nom="synchro" />{gardes > 1 ? `${gardes} tickets gardés` : 'Un ticket gardé'} : ajout automatique au retour du réseau.</p>}
      <Lecture de={lecture}>{(cartes) => {
        const cadeaux = cadeauxDe(cartes)
        return (
          <>
            {cadeaux.length > 0 && <Link className="panneau sable ligne" style={{ textDecoration: 'none' }} to="cadeaux"><Icone nom="cadeau" /><span className="large">{cadeaux.length > 1 ? `${cadeaux.length} cadeaux vous attendent` : `${cadeaux[0].label} chez ${cadeaux[0].commerce.name}`}</span><Icone nom="droite" /></Link>}
            {cartes.length ? <div className="pile-cartes">{cartes.map((c) => <Carte key={c.merchant.id} commerce={c.merchant} programme={c.programs[0]} vers={`/app/cartes/${c.merchant.id}`} />)}</div>
              : <Vide titre="Votre première carte arrive au premier scan"><p>Après un achat, scannez le code affiché par le commerçant. Vous pouvez aussi choisir une boutique maintenant.</p><p style={{ marginTop: 16 }}><Link className="bouton" to="decouvrir">Voir les boutiques</Link></p></Vide>}
          </>
        )
      }}</Lecture>
    </Page>
  )
}

function Retour({ vers, titre }) {
  return <div className="ligne"><Link className="rond" to={vers} aria-label="Retour"><Icone nom="gauche" /></Link><h1>{titre}</h1></div>
}

function Detail() {
  const { id } = useParams()
  const lecture = useLecture('/me/cards')
  const historique = useLecture(`/me/history?limit=200&merchant=${id}`)
  return (
    <div className="pile"><Lecture de={lecture}>{(cartes) => {
      const carte = cartes.find((c) => c.merchant.id === id)
      if (!carte) return <Navigate to="/app" replace />
      return (
        <>
          <Retour vers="/app" titre={carte.merchant.name} />
          {(carte.programs.length ? carte.programs : [null]).map((p, i) => <Carte key={i} commerce={carte.merchant} programme={p} />)}
          {carte.rewards.map((r) => <Link key={r.id} className="panneau sable ligne" to={`/app/cadeaux/${r.id}`}><Icone nom="cadeau" /><span className="large">{r.label}, jusqu’au {jour(r.expiresAt)}</span><Icone nom="droite" /></Link>)}
          <Link className="panneau rangee" to="partage"><Icone nom="cadenas" /><span className="large"><b>Ce que cette boutique sait de vous</b><br /><span className="petit doux">Vous êtes le client n° {carte.clientNumber}. Choisir ce que vous partagez.</span></span><Icone nom="droite" /></Link>
          <section className="panneau"><h2>Mes achats ici</h2><Lecture de={historique}>{(achats) => achats.length ? achats.map((a) => <Achat key={a.id} achat={a} />) : <p className="doux">Aucun achat pour le moment.</p>}</Lecture></section>
        </>
      )
    }}</Lecture></div>
  )
}

const Achat = ({ achat: a }) => (
  <div className="rangee"><div className="large"><b>{a.kind === 'REVERSAL' ? `Achat annulé, ${fcfa(a.amount)}` : fcfa(a.amount)}</b><p className="petit doux">{quand(a.occurredAt)}{a.offline ? ', sans réseau' : ''}{a.reason && `. ${a.reason}`}</p></div><b>{a.gains.map((g) => `${g.value > 0 ? '+' : ''}${unites(g.value, g.unit)}`).join(', ')}</b></div>
)

function Scan() {
  const { moi } = useSession()
  const [etat, setEtat] = useState(null)
  const lu = async ({ jeton }) => {
    await garderTicket(jeton, moi.id)
    try {
      const gain = await appeler('POST', '/scan', { token: jeton })
      await oublierTicket(jeton)
      setEtat({ gain })
    } catch (erreur) {
      if (!horsReseau(erreur)) await oublierTicket(jeton)
      setEtat({ erreur })
    }
  }
  const recommencer = () => setEtat(null)
  if (etat?.gain) return <Gain gain={etat.gain} recommencer={recommencer} />
  if (horsReseau(etat?.erreur)) return <TicketGarde recommencer={recommencer} />
  if (etat) return <div className="panneau pile"><h1>Ticket non ajouté</h1><p>{etat.erreur.message}</p><button type="button" className="bouton" onClick={recommencer}>Scanner à nouveau</button></div>
  return (
    <Page titre="Visez le code du commerçant" sous="Il s’affiche sur son écran après votre achat.">
      <Scanner types={['T', 'O']} lu={lu} consigne="Placez le code dans le cadre." />
      <Link className="bouton second" to="/app/code">Montrer mon code à la place</Link>
    </Page>
  )
}

/** Magasin dont le logiciel n'imprime pas de code Kado : le client recopie son ticket. */
function Recu() {
  const { magasin } = useParams()
  const boutiques = useLecture('/shops')
  const [bilan, setBilan] = useState(null)
  if (bilan?.gain) return <Gain gain={bilan.gain} recommencer={() => setBilan(null)} />
  if (bilan) return <div className="panneau sable pile" role="status"><h1>Ticket enregistré</h1><p>Vos points arrivent quand le magasin envoie ses ventes, en général le soir même. Gardez votre ticket jusque-là.</p><button type="button" className="bouton" onClick={() => setBilan(null)}>Ajouter un autre ticket</button></div>
  return (
    <Lecture de={boutiques}>{(liste) => {
      const boutique = liste.find((b) => b.stores.some((s) => s.id === magasin))
      if (!boutique) return <Vide titre="Magasin introuvable"><Link to="/app/decouvrir">Voir les boutiques</Link></Vide>
      return (
        <Page titre={`Votre ticket ${boutique.name}`} sous="Recopiez ce qui est imprimé, dans les trois jours.">
          <Formulaire libelle="Ajouter mon ticket" envoyer={async (c) => setBilan(await appeler('POST', '/me/receipts', { storeId: magasin, ...c }))}>
            <Champ nom="reference" libelle="Numéro du ticket" autoComplete="off" autoCapitalize="characters" required maxLength={64} />
            <Champ nom="amount" libelle="Montant total payé, en FCFA" inputMode="numeric" required />
          </Formulaire>
        </Page>
      )
    }}</Lecture>
  )
}

function MonCode() {
  const { moi, actualiser } = useSession()
  const [jeton, setJeton] = useState(undefined)
  useEffect(() => {
    let minuterie
    const produire = async () => {
      const telephone = await telephoneDe(moi.id)
      setJeton(telephone ? await codeClient(telephone) : null)
      minuterie = setTimeout(produire, 30_000) // un code photographié ne sert plus après 2 minutes
    }
    produire()
    return () => clearTimeout(minuterie)
  }, [moi])
  return (
    <div className="pile centre">
      <h1>Montrez ce code à la caisse</h1>
      {jeton && <Qr contenu={jeton} titre="Votre code client" />}
      {jeton === null && <div className="panneau pile-s"><p>Cet appareil doit être préparé une fois avec du réseau.</p><Bouton onClick={actualiser}>Préparer maintenant</Bouton></div>}
      <p className="doux">Il change toutes les 30 secondes et marche sans réseau.</p>
      <Link to="/app/scanner">Scanner le code du commerçant</Link>
    </div>
  )
}

function Cadeaux() {
  const lecture = useLecture('/me/cards')
  return (
    <Page titre="Mes cadeaux">
      <Lecture de={lecture}>{(cartes) => {
        const cadeaux = cadeauxDe(cartes).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt))
        if (!cadeaux.length) return <Vide titre="Pas encore de cadeau"><p>Ils apparaissent ici dès que la règle d’une boutique est atteinte.</p></Vide>
        return <div className="panneau">{cadeaux.map((c) => <Link key={c.id} className="rangee" to={c.id}><span className="pastille" style={{ background: c.commerce.color }}><Icone nom="cadeau" /></span><span className="large"><b>{c.label}</b><br /><span className="petit doux">{c.commerce.name}, jusqu’au {jour(c.expiresAt)}</span></span><Icone nom="droite" /></Link>)}</div>
      }}</Lecture>
    </Page>
  )
}

function Cadeau() {
  const { id } = useParams()
  const { enLigne } = useSession()
  const aller = useNavigate()
  const lecture = useLecture('/me/cards', { toutes: 3000 }) // on guette le scan de la caisse
  const [code, setCode] = useState(null)
  const [recu, setRecu] = useState(false)
  if (recu) return <div className="gagne pile centre"><h1>Bon cadeau !</h1><button type="button" className="bouton accent" onClick={() => aller('/app')}>Revenir à mes cartes</button></div>
  return (
    <div className="pile"><Lecture de={lecture}>{(cartes) => {
      const cadeau = cadeauxDe(cartes).find((c) => c.id === id)
      if (!cadeau) return <Vide titre="Ce cadeau n’est plus disponible"><Link to="/app/cadeaux">Voir mes cadeaux</Link></Vide>
      const scanne = cadeau.status === 'RESERVED'
      return (
        <>
          <Retour vers="/app/cadeaux" titre={cadeau.label} />
          <p className="doux">Chez {cadeau.commerce.name}, jusqu’au {jour(cadeau.expiresAt)}.</p>
          {scanne ? (
            <div className="panneau sable pile"><h2>La caisse a scanné votre cadeau</h2><p>Confirmez seulement quand vous l’avez en main.</p>
              <Bouton genre="accent" onClick={async () => { await appeler('POST', `/me/rewards/${id}/confirm`); setRecu(true) }}>J’ai reçu mon cadeau</Bouton></div>
          ) : code ? <div className="pile centre"><Qr contenu={code.token} titre="Code de votre cadeau" /><p className="doux">Montrez ce code à la caisse. Valable jusqu’à {new Date(code.expiresAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.</p></div>
            : <Bouton disabled={!enLigne} onClick={async () => setCode(await appeler('POST', `/me/rewards/${id}/show`))}>Utiliser maintenant</Bouton>}
          {!enLigne && <p className="panneau sable">Utiliser un cadeau demande du réseau, pour qu’il ne serve qu’une fois. Il reste à vous.</p>}
        </>
      )
    }}</Lecture></div>
  )
}

function Decouvrir() {
  const { annoncer } = useSession()
  const boutiques = useLecture('/shops')
  const cartes = useLecture('/me/cards')
  const [recherche, setRecherche] = useState('')
  const [ici, setIci] = useState(null)
  const miennes = new Set(cartes.donnees?.map((c) => c.merchant.id))
  const texte = recherche.trim().toLowerCase()
  return (
    <Page titre="Découvrir">
      <label className="champ">Commerce, activité ou quartier<input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} /></label>
      <div>{ici ? <Etiquette genre="ok"><Icone nom="repere" taille={18} />Les plus proches d’abord</Etiquette> : <Bouton genre="second" onClick={async () => setIci((await maPosition()).point)}><Icone nom="repere" />Autour de moi</Bouton>}</div>
      <Lecture de={boutiques}>{(toutes) => {
        const trouvees = toutes.filter((b) => [b.name, b.sector, ...b.stores.map((s) => s.address)].join(' ').toLowerCase().includes(texte))
          .map((b) => ({ ...b, proche: plusProche(b.stores, ici) }))
        if (ici) trouvees.sort((a, b) => (a.proche?.metres ?? Infinity) - (b.proche?.metres ?? Infinity))
        if (!trouvees.length) return <Vide titre="Aucun commerce ne correspond"><p>Essayez un autre mot.</p></Vide>
        return <div className="grille">{trouvees.map((b) => (
          <div key={b.id} className="panneau pile-s">
            <div className="ligne"><span className="pastille" style={{ background: b.color }}>{b.name[0]}</span><div className="large"><h2>{b.name}</h2><p className="petit doux">{b.sector}{(b.proche ?? b.stores[0])?.address && `, ${(b.proche ?? b.stores[0]).address}`}</p></div></div>
            {b.proche && <div className="ligne entre">{ici ? <b>À {ecrireDistance(b.proche.metres)}</b> : <span />}<a className="bouton second mini" href={itineraire(b.proche)} target="_blank" rel="noreferrer"><Icone nom="repere" taille={18} />Y aller</a></div>}
            {b.offers.map((o) => <p key={o} className="panneau sable petit">{o}</p>)}
            {miennes.has(b.id) ? <Etiquette genre="ok"><Icone nom="coche" taille={18} />Dans mes cartes</Etiquette>
              : <Bouton genre="second" onClick={async () => { await appeler('POST', '/me/cards', { merchantId: b.id }); annoncer(`Carte ${b.name} ajoutée.`); await cartes.recharger() }}>Ajouter la carte</Bouton>}
          </div>
        ))}</div>
      }}</Lecture>
    </Page>
  )
}
