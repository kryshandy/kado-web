import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router'
import { appeler } from '../../coeur/api'
import { codeClient, reclamer, telephoneDe, ticketsGardes } from '../../coeur/horsligne'
import { ecrireDistance, itineraire, maPosition, plusProche } from '../../coeur/position'
import { Carte, PileDeCartes } from '../../interface/Carte'
import { Bouton, Champ, Etiquette, Fenetre, Formulaire, Lecture, Page, Qr, Vide, useLecture } from '../../interface/communs'
import { Coque } from '../../interface/Coque'
import { SECTEURS, chez, fcfa, jour, phrase, quand, souder, unites } from '../../interface/formats'
import { Icone } from '../../interface/icones'
import { Noeud, Papier, Vignette, tons } from '../../interface/papier'
import { Plan } from '../../interface/Plan'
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
        <Route path="decouvrir/:id" element={<Boutique />} />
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
  const lecture = useLecture('/me/cards', { copie: true })
  const [gardes, setGardes] = useState(0)
  useEffect(() => { ticketsGardes(moi.id).then((t) => setGardes(t.length)) }, [moi, lecture.donnees])
  return (
    <Page titre="Mes cartes" sous={moi.firstName ? `Bonjour ${moi.firstName}` : 'Bonjour'} action={<Link className="bouton second mini" to="code"><Icone nom="qr" />Mon code</Link>}>
      {gardes > 0 && <p className="panneau sable ligne"><Icone nom="synchro" />{gardes > 1 ? `${gardes} tickets gardés` : 'Un ticket gardé'} : à vérifier au retour du réseau.</p>}
      <Lecture de={lecture}>{(cartes) => {
        const cadeaux = cadeauxDe(cartes)
        return (
          <>
            {cadeaux.length > 0 && <Link className="panneau sable ligne" style={{ textDecoration: 'none' }} to="cadeaux"><Icone nom="cadeau" /><span className="large">{cadeaux.length > 1 ? `${cadeaux.length} cadeaux vous attendent` : `${phrase(cadeaux[0].label)} ${chez(cadeaux[0].commerce.name)}`}</span><Icone nom="droite" /></Link>}
            {cartes.length ? <PileDeCartes cartes={cartes} />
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
  const lecture = useLecture('/me/cards', { copie: true })
  const historique = useLecture(`/me/history?limit=200&merchant=${id}`)
  return (
    <div className="pile"><Lecture de={lecture}>{(cartes) => {
      const carte = cartes.find((c) => c.merchant.id === id)
      if (!carte) return <Navigate to="/app" replace />
      return (
        <>
          <Retour vers="/app" titre={carte.merchant.name} />
          {(carte.programs.length ? carte.programs : [null]).map((p, i) => <div key={i} className="pile-s"><Carte commerce={carte.merchant} programme={p} cadeau={i ? null : carte.rewards[0]} versCadeau={!i && carte.rewards[0] && `/app/cadeaux/${carte.rewards[0].id}`} />{p && <p className="doux petit">{souder(p.text)}</p>}</div>)}
          {carte.rewards.slice(1).map((r) => <Link key={r.id} className="panneau sable ligne" to={`/app/cadeaux/${r.id}`}><Icone nom="cadeau" /><span className="large">{phrase(r.label)}, jusqu’au {jour(r.expiresAt)}</span><Icone nom="droite" /></Link>)}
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
  const lu = async ({ jeton, type }) => {
    try {
      setEtat({ gain: await reclamer(jeton, moi.id) })
    } catch (erreur) {
      setEtat({ erreur, sansReseau: type === 'O' })
    }
  }
  const recommencer = () => setEtat(null)
  if (etat?.gain) return <Gain gain={etat.gain} recommencer={recommencer} />
  if (etat?.erreur.garde) return <TicketGarde sansReseau={etat.sansReseau} recommencer={recommencer} />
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
      {jeton === null && <div className="panneau pile-s"><p>Cet appareil doit être préparé une fois avec du réseau.</p><Bouton onClick={async () => { await actualiser(); if (!(await telephoneDe(moi.id))) throw new Error('Kado ne répond pas encore. Réessayez dans un instant.') }}>Préparer maintenant</Bouton></div>}
      <p className="doux">Il change toutes les 30 secondes et marche sans réseau.</p>
      <Link className="bouton second" to="/app/scanner">Scanner le code du commerçant</Link>
    </div>
  )
}

function Cadeaux() {
  const lecture = useLecture('/me/cards', { copie: true })
  return (
    <Page titre="Mes cadeaux">
      <Lecture de={lecture}>{(cartes) => {
        const cadeaux = cadeauxDe(cartes).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt))
        if (!cadeaux.length) return <Vide titre="Pas encore de cadeau"><p>Ils apparaissent ici dès que la règle d’une boutique est atteinte.</p></Vide>
        return <div className="panneau">{cadeaux.map((c) => <Link key={c.id} className="rangee" to={c.id}><Vignette commerce={c.commerce} taille={48} /><span className="large"><b>{phrase(c.label)}</b><br /><span className="petit doux">{c.commerce.name}, jusqu’au {jour(c.expiresAt)}</span></span><Icone nom="droite" /></Link>)}</div>
      }}</Lecture>
    </Page>
  )
}

function Cadeau() {
  const { id } = useParams()
  const { enLigne } = useSession()
  const aller = useNavigate()
  const [code, setCode] = useState(null)
  const [scan, setScan] = useState(false) // la caisse l'avait scanné : s'il disparaît, c'est qu'elle l'a remis
  const lecture = useLecture('/me/cards', { toutes: code || scan ? 3000 : undefined }) // on guette le scan, puis la remise
  const [recu, setRecu] = useState(false)
  const vu = lecture.donnees && cadeauxDe(lecture.donnees).find((c) => c.id === id)?.status
  if (vu && scan !== (vu === 'RESERVED')) setScan(vu === 'RESERVED')
  const montrer = async () => {
    const recu = await appeler('POST', `/me/rewards/${id}/show`)
    setCode({ ...recu, fin: Date.now() + DUREE_CODE })
  }
  const fete = <div className="gagne pile centre"><Noeud taille={130} contour="var(--sur-orange)" /><h1>Bon cadeau !</h1><p>Il est bien utilisé. À la prochaine !</p><button type="button" className="bouton accent" onClick={() => aller('/app')}>Revenir à mes cartes</button></div>
  if (recu) return fete
  return (
    <div className="pile"><Lecture de={lecture}>{(cartes) => {
      const cadeau = cadeauxDe(cartes).find((c) => c.id === id)
      if (!cadeau && scan) return fete
      if (!cadeau) return <Vide titre="Ce cadeau n’est plus disponible"><p>Il a été utilisé, ou sa date est passée.</p><Link to="/app/cadeaux">Voir mes cadeaux</Link></Vide>
      const scanne = cadeau.status === 'RESERVED'
      return (
        <>
          <Retour vers="/app/cadeaux" titre={phrase(cadeau.label)} />
          {(!code || scanne) && <div className="paquet" style={tons(cadeau.commerce.color)}><Papier commerce={cadeau.commerce} echelle={1.3} /><i /><Noeud taille={130} /></div>}
          <p className="doux">À utiliser {chez(cadeau.commerce.name)}, jusqu’au {jour(cadeau.expiresAt)}.</p>
          {scanne ? (
            <div className="panneau sable pile"><h2>La caisse a scanné votre cadeau</h2><p>Confirmez seulement quand vous l’avez en main.</p>
              <Bouton genre="accent" onClick={async () => { await appeler('POST', `/me/rewards/${id}/confirm`); setRecu(true) }}>J’ai reçu mon cadeau</Bouton></div>
          ) : code ? <CodeMinute code={code} renouveler={montrer} />
            : <Bouton disabled={!enLigne} onClick={montrer}>Utiliser maintenant</Bouton>}
          {!enLigne && <p className="panneau sable">Utiliser un cadeau demande du réseau, pour qu’il ne serve qu’une fois. Il reste à vous.</p>}
        </>
      )
    }}</Lecture></div>
  )
}

// Compté depuis la réception : l'horloge du téléphone peut avancer ou retarder, le code reste montré 10 minutes.
const DUREE_CODE = 10 * 60_000

/** Un code qui expire dit combien de temps il reste, puis propose d'en refaire un. */
function CodeMinute({ code, renouveler }) {
  const [maintenant, setMaintenant] = useState(Date.now)
  useEffect(() => { const m = setInterval(() => setMaintenant(Date.now()), 1000); return () => clearInterval(m) }, [])
  const s = Math.floor((code.fin - maintenant) / 1000)
  if (s < 0) return <div className="panneau pile-s"><h2>Ce code a expiré</h2><p>Votre cadeau est toujours là. Affichez un nouveau code quand vous êtes à la caisse.</p><div><Bouton onClick={renouveler}>Nouveau code</Bouton></div></div>
  return <div className="pile centre"><Qr contenu={code.token} titre="Code de votre cadeau" /><p><b>Montrez ce code à la caisse.</b></p><p className={`compte ${s < 60 ? 'erreur' : 'doux'}`}>Valable encore {s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`}</p></div>
}

const cadeauDe = (b) => { const c = b.gifts?.[0] ?? b.offers[0]; return c ? souder(phrase(c)) : 'Cadeau bientôt annoncé' }
const lieuDe = (b, proche) => [b.sector === 'autre' ? 'Commerce' : phrase(b.sector), (proche ?? b.stores[0])?.address, proche?.metres != null && `à ${ecrireDistance(proche.metres)}`].filter(Boolean).join(', ')

/** Tout l'annuaire Kado : d'abord les commerces que le client n'a pas encore, puis ceux de ses cartes. */
function Decouvrir() {
  const boutiques = useLecture('/shops')
  const cartes = useLecture('/me/cards')
  const [recherche, setRecherche] = useState('')
  const [secteur, setSecteur] = useState(null)
  const [ici, setIci] = useState(null)
  const miennes = new Set(cartes.donnees?.map((c) => c.merchant.id))
  const texte = recherche.trim().toLowerCase()
  const localiser = <Bouton genre="mini" onClick={async () => setIci((await maPosition()).point)}><Icone nom="repere" taille={20} />{ici ? 'Recentrer' : 'Autour de moi'}</Bouton>
  return (
    <Page titre="Découvrir">
      <label className="recherche"><Icone nom="loupe" /><span className="sr">Commerce, activité ou quartier</span><input type="search" placeholder="Commerce, activité ou quartier" value={recherche} onChange={(e) => setRecherche(e.target.value)} /></label>
      <Lecture de={boutiques}>{(toutes) => {
        if (!toutes.length) return <Vide titre="Les premières boutiques arrivent bientôt"><p>Elles s’afficheront ici dès leur inscription.</p></Vide>
        const secteurs = SECTEURS.filter((s) => toutes.some((b) => b.sector === s))
        const trouvees = toutes.filter((b) => (!secteur || b.sector === secteur) && [b.name, b.sector, ...b.stores.map((s) => s.address)].join(' ').toLowerCase().includes(texte))
          .map((b) => ({ ...b, proche: plusProche(b.stores, ici) }))
        if (ici) trouvees.sort((a, b) => (a.proche?.metres ?? Infinity) - (b.proche?.metres ?? Infinity))
        const groupes = [['À découvrir', trouvees.filter((b) => !miennes.has(b.id))], ['Déjà dans vos cartes', trouvees.filter((b) => miennes.has(b.id))]]
        return (
          <>
            {secteurs.length > 1 && <div className="filtres" role="group" aria-label="Activité">{[null, ...secteurs].map((s) => <button key={s ?? 'tous'} type="button" aria-pressed={secteur === s} onClick={() => setSecteur(s)}>{s === 'autre' ? 'Autres' : s ? phrase(s) : 'Tous'}</button>)}</div>}
            {trouvees.length ? <Plan key={trouvees.map((b) => b.id).sort().join()} boutiques={trouvees} ici={ici} miennes={miennes} localiser={localiser} />
              : <Vide titre="Aucune boutique trouvée"><p>Essayez un autre mot.</p><p style={{ marginTop: 16 }}><button type="button" className="bouton second" onClick={() => { setRecherche(''); setSecteur(null) }}>Tout afficher</button></p></Vide>}
            {trouvees.length > 0 && !ici && <p className="petit doux">Votre position reste sur votre appareil.</p>}
            {groupes.map(([titre, liste]) => liste.length > 0 && <section key={titre} className="pile-s"><h2>{titre}</h2><div className="panneau">{liste.map((b) => (
              <Link key={b.id} className="rangee" to={b.id}><Vignette commerce={b} /><span className="large"><b>{b.name}</b><br /><span className="petit doux">{lieuDe(b, b.proche)}</span><br /><b className="petit" style={{ ...tons(b.color), color: 'var(--fonce)' }}>{cadeauDe(b)}</b></span>{miennes.has(b.id) ? <Etiquette genre="ok"><Icone nom="coche" taille={16} />Ajoutée</Etiquette> : <Icone nom="droite" />}</Link>
            ))}</div></section>)}
          </>
        )
      }}</Lecture>
    </Page>
  )
}

/** La page d'une boutique : son papier, ce qu'on y gagne, où la trouver. */
function Boutique() {
  const { id } = useParams()
  const boutiques = useLecture('/shops')
  const cartes = useLecture('/me/cards')
  const [ajoutee, setAjoutee] = useState(false)
  return (
    <div className="pile"><Lecture de={boutiques}>{(toutes) => {
      const b = toutes.find((x) => x.id === id)
      if (!b) return <Vide titre="Boutique introuvable"><Link to="/app/decouvrir">Voir les boutiques</Link></Vide>
      const mienne = cartes.donnees?.some((c) => c.merchant.id === id)
      return (
        <>
          <div className="vitrine" style={tons(b.color)}><Papier commerce={b} echelle={1.5} /><i /><Noeud taille={104} /><Link className="rond" to="/app/decouvrir" aria-label="Retour"><Icone nom="gauche" /></Link></div>
          <div><h1>{b.name}</h1><p className="doux">{lieuDe(b)}</p></div>
          {b.offers.map((o, i) => <div key={o} className="panneau pile-s" style={{ ...tons(b.color), background: 'var(--fonce)', color: 'var(--clair)' }}><p className="petit">Votre cadeau</p><h2 style={{ color: '#fff', fontSize: 22 }}>{souder(phrase(b.gifts?.[i] ?? o))}</h2><p>{souder(o)}</p></div>)}
          {!b.offers.length && <Vide titre="Pas encore de règle de fidélité"><p>Vous pouvez déjà ajouter la carte. Elle se remplira dès que la boutique publiera sa règle.</p></Vide>}
          {mienne ? <Etiquette genre="ok"><Icone nom="coche" taille={18} />Dans mes cartes</Etiquette>
            : <Bouton onClick={async () => { await appeler('POST', '/me/cards', { merchantId: id }); setAjoutee(true); await cartes.recharger() }}>Ajouter la carte</Bouton>}
          {b.stores.map((s) => <div key={s.id} className="panneau pile-s">
            {b.stores.length > 1 && <h3>{s.name}</h3>}
            <p className="ligne"><Icone nom="repere" /><span>{s.address || 'Adresse non indiquée'}</span></p>
            {s.hours && <p className="ligne"><Icone nom="horloge" /><span>{s.hours}</span></p>}
            <div className="ligne plie">{s.latitude != null && <a className="bouton second mini" href={itineraire(s)} target="_blank" rel="noreferrer"><Icone nom="droite" taille={18} />Y aller</a>}{s.phone && <a className="bouton second mini" href={`tel:${s.phone}`}><Icone nom="appeler" taille={18} />Appeler</a>}</div>
          </div>)}
          <p className="petit doux">Elle ne connaîtra qu’un numéro de client et vos achats chez elle. Vous choisissez le reste.</p>
          {ajoutee && <Fenetre titre="Votre carte est prête" fermer={() => setAjoutee(false)}><Carte commerce={b} annonce={cadeauDe(b)} /><p className="doux">{b.offers.length ? 'Après un achat, scannez le code du commerçant : Kado vérifie s’il compte.' : 'La boutique n’a pas encore publié sa règle.'}</p><Link className="bouton" to={`/app/cartes/${id}`}>Voir ma carte</Link></Fenetre>}
        </>
      )
    }}</Lecture></div>
  )
}
