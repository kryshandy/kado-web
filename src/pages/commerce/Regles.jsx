import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { appeler } from '../../coeur/api'
import { coutMax, phrase, simuler } from '../../coeur/regles'
import { Carte } from '../../interface/Carte'
import { Bouton, Champ, Etiquette, Lecture, Page, Vide, useLecture } from '../../interface/communs'
import { fcfa, jour, unites } from '../../interface/formats'
import { useSession } from '../../session'

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const COMPTE = [['STAMPS', 'Les visites', '1 achat = 1 tampon'], ['POINTS', 'Les points', 'Selon le montant'], ['CUMULATIVE_AMOUNT', 'Le total dépensé', 'Achats additionnés']]
const CADEAU = [['PERCENT_DISCOUNT', 'Réduction en %'], ['AMOUNT_DISCOUNT', 'Somme offerte'], ['FREE_ITEM', 'Article offert'], ['GIFT', 'Autre cadeau']]
const palier = (threshold) => ({ threshold, reward: { type: 'PERCENT_DISCOUNT', value: 10, label: '10 % de réduction', maxDiscountAmount: null, validDays: 30 } })
const NEUVE = {
  name: 'Fidélité', counter: { type: 'STAMPS', unit: 'achat' }, conditions: { minAmount: 0, daysOfWeek: [1, 2, 3, 4, 5, 6, 7], timeWindows: [], storeIds: [] },
  tiers: [palier(5)], cycle: 'RESET', limits: { maxCreditsPerClientPerDay: 1, maxPointsPerTransaction: null },
}

export function Regles() {
  const { commerce, annoncer } = useSession()
  const lecture = useLecture('/merchant/programs')
  const proprietaire = commerce.role === 'OWNER'
  const changer = (p, status, dit) => async () => { await appeler('PATCH', `/merchant/programs/${p.id}`, { status }); annoncer(dit); await lecture.recharger() }
  return (
    <Page titre="Règles de fidélité" sous="Modifier une règle ne change jamais les achats déjà faits." action={proprietaire && <Link className="bouton" to="nouvelle">Créer une règle</Link>}>
      <Lecture de={lecture}>{(liste) => liste.length ? <div className="grille">{liste.map((p) => (
        <section key={p.id} className="panneau pile">
          <div className="ligne entre"><h2>{p.definition.name}</h2><Etiquette genre={p.status === 'ACTIVE' ? 'ok' : 'attention'}>{p.status === 'ACTIVE' ? 'Active' : p.status === 'PAUSED' ? 'En pause' : 'Brouillon'}</Etiquette></div>
          <p>{p.text}</p><p className="petit doux">Version {p.version}, depuis le {jour(p.publishedAt)}</p>
          {proprietaire && <div className="ligne plie"><Link className="bouton second mini" to={p.id}>Modifier</Link>
            {p.status === 'ACTIVE' ? <Bouton genre="second mini" onClick={changer(p, 'PAUSED', 'Règle en pause.')}>Mettre en pause</Bouton> : <Bouton genre="mini" onClick={changer(p, 'ACTIVE', 'Règle active.')}>Reprendre</Bouton>}
            <Bouton genre="danger mini" onClick={async () => { if (window.confirm('Arrêter cette règle ? Les cadeaux déjà gagnés restent valables. Elle ne pourra pas être reprise.')) await changer(p, 'ENDED', 'Règle arrêtée.')() }}>Arrêter</Bouton></div>}
        </section>
      ))}</div> : <Vide titre="Pas encore de règle"><p>Choisissez ce qui compte, puis le cadeau. Vous voyez le résultat avant de publier.</p></Vide>}</Lecture>
    </Page>
  )
}

export function Editeur() {
  const { id } = useParams()
  const lecture = useLecture('/merchant/programs')
  if (id === 'nouvelle') return <Formule depart={NEUVE} />
  return <Lecture de={lecture}>{(liste) => { const p = liste.find((x) => x.id === id); return p ? <Formule key={id} depart={p.definition} id={id} /> : <Vide titre="Règle introuvable"><Link to="/commerce/regles">Voir les règles</Link></Vide> }}</Lecture>
}

const Nombre = ({ libelle, valeur, changer, ...reste }) => <Champ libelle={libelle} type="number" min={1} required value={valeur ?? ''} onChange={(e) => changer(e.target.value === '' ? null : Number(e.target.value))} {...reste} />;

// Déterminer la limite par défaut selon le type de contre
const limiteParDefaut = (type) => type === 'STAMPS' ? 1 : 3;

function Formule({ depart, id }) {
  const { commerce, annoncer } = useSession()
  const aller = useNavigate()
  // Une ancienne règle peut ne pas avoir de limite : on la montre vide, jamais une valeur qui ne serait pas envoyée.
  const [r, setR] = useState(() => (id ? depart : { ...depart, limits: { ...depart.limits, maxCreditsPerClientPerDay: depart.limits.maxCreditsPerClientPerDay ?? limiteParDefaut(depart.counter.type) } }))
  const [erreur, setErreur] = useState(null)
  const [occupe, setOccupe] = useState(false)
  const envoi = useRef(false)
  const poser = (champ, valeur) => setR((avant) => ({ ...avant, [champ]: { ...avant[champ], ...valeur } }))
  const poserPalier = (i, f) => setR((avant) => ({ ...avant, tiers: avant.tiers.map((t, j) => (i === j ? f(t) : t)) }))
  const cadeau = (i, valeur) => poserPalier(i, (t) => {
    const reward = { ...t.reward, ...valeur }
    // La phrase suit le montant saisi ; un cadeau libre garde son propre nom.
    if (reward.type === 'PERCENT_DISCOUNT') reward.label = `${reward.value ?? ''} % de réduction`
    if (reward.type === 'AMOUNT_DISCOUNT') reward.label = `${fcfa(reward.value ?? 0)} offerts`
    return { ...t, reward }
  })
  const changerType = (type) => {
    const defaut = { STAMPS: 5, POINTS: 100, CUMULATIVE_AMOUNT: 50000 }[type]
    setR((a) => ({ ...a, limits: { ...a.limits, maxCreditsPerClientPerDay: limiteParDefaut(type) }, counter: { type, unit: a.counter.unit, ...(type === 'POINTS' && { per: { amount: 500, points: 1 } }) }, tiers: a.tiers.map((t, i) => ({ ...t, threshold: defaut * (i + 1) })) }))
  }
  const fiche = useLecture('/merchant')
  const complet = r.tiers.every((t) => t.threshold && t.reward.label && (!t.reward.type.endsWith('DISCOUNT') || t.reward.value)) && (!r.counter.per || (r.counter.per.amount && r.counter.per.points)) && r.conditions.daysOfWeek.length > 0 && Boolean(r.limits.maxCreditsPerClientPerDay)
  const cout = complet && coutMax(r)
  const achats = [Math.max(500, Math.floor((r.conditions.minAmount ?? 0) / 2)), Math.max(5000, r.conditions.minAmount ?? 0), 25000].map((m, i) => (i && m < r.conditions.minAmount ? r.conditions.minAmount * 2 : m))
  const fenetre = r.conditions.timeWindows[0]
  const unite = { STAMPS: 'tampons', POINTS: 'points', CUMULATIVE_AMOUNT: 'FCFA dépensés' }[r.counter.type]

  const publier = async (e) => {
    e.preventDefault()
    if (envoi.current) return // deux touches rapides créeraient deux règles, donc deux cadeaux à devoir
    envoi.current = true
    setOccupe(true)
    setErreur(null)
    try {
      const regle = { ...r, conditions: { ...r.conditions, minAmount: r.conditions.minAmount ?? 0 } }
      await (id ? appeler('PUT', `/merchant/programs/${id}`, regle, 70_000) : appeler('POST', '/merchant/programs', regle, 70_000)) // le serveur peut dormir
      annoncer('Règle publiée.')
      aller('/commerce/regles')
    } catch (refus) { setErreur(refus.message + (refus.details?.tiers ? ' Chaque palier doit être plus haut que le précédent.' : '')) } finally { envoi.current = false; setOccupe(false) }
  }
  return (
    <form onSubmit={publier}>
      <Page titre={id ? 'Modifier la règle' : 'Nouvelle règle'} sous={id && 'Les clients gardent leurs points. Les achats déjà faits ne changent pas.'}>
        <div className="grille">
          <div className="pile">
            <fieldset className="panneau pile" style={{ border: 0 }}><h2>1. Ce qui compte</h2>
              <div className="choix">{COMPTE.map(([v, t, d]) => <label key={v}><input type="radio" name="compte" disabled={Boolean(id) && r.counter.type !== v} checked={r.counter.type === v} onChange={() => changerType(v)} />{t}<small className="doux">{d}</small></label>)}</div>
              {id && <p className="petit doux">Pour compter autrement, arrêtez cette règle et créez-en une autre.</p>}
              {r.counter.type === 'POINTS' && <div className="deux"><Nombre libelle="Points gagnés" valeur={r.counter.per.points} changer={(points) => poser('counter', { per: { ...r.counter.per, points } })} /><Nombre libelle="Pour chaque (FCFA)" valeur={r.counter.per.amount} changer={(amount) => poser('counter', { per: { ...r.counter.per, amount } })} /></div>}
              {r.counter.type === 'STAMPS' && <Champ libelle="Une visite, c’est…" value={r.counter.unit} maxLength={20} required onChange={(e) => poser('counter', { unit: e.target.value })} aide="Au singulier : achat, coiffure, repas" />}
            </fieldset>
            <fieldset className="panneau pile" style={{ border: 0 }}><h2>2. Le cadeau</h2>
              {r.tiers.map((t, i) => (
                <div key={i} className="pile" style={i ? { borderTop: '1px solid var(--trait)', paddingTop: 20 } : undefined}>
                  <Nombre libelle={r.tiers.length > 1 ? `Palier ${i + 1}, en ${unite}` : `Débloqué après, en ${unite}`} valeur={t.threshold} changer={(threshold) => poserPalier(i, (x) => ({ ...x, threshold }))} />
                  <div className="choix">{CADEAU.map(([v, nom]) => <label key={v}><input type="radio" name={`cadeau${i}`} checked={t.reward.type === v} onChange={() => cadeau(i, { type: v, maxDiscountAmount: null, ...({ PERCENT_DISCOUNT: { value: 10 }, AMOUNT_DISCOUNT: { value: 2000 } }[v] ?? { value: null, label: '' }) })} />{nom}</label>)}</div>
                  <div className="deux">
                    {t.reward.type === 'PERCENT_DISCOUNT' && <><Nombre libelle="Réduction (%)" max={100} valeur={t.reward.value} changer={(value) => cadeau(i, { value })} /><Nombre libelle="Sans dépasser (FCFA)" required={false} placeholder="Sans limite" valeur={t.reward.maxDiscountAmount} changer={(maxDiscountAmount) => cadeau(i, { maxDiscountAmount })} /></>}
                    {t.reward.type === 'AMOUNT_DISCOUNT' && <Nombre libelle="Somme offerte (FCFA)" valeur={t.reward.value} changer={(value) => cadeau(i, { value })} />}
                    {!t.reward.type.endsWith('DISCOUNT') && <Champ libelle="Le cadeau" placeholder="un jus offert" required minLength={2} maxLength={120} value={t.reward.label} onChange={(e) => cadeau(i, { label: e.target.value })} />}
                    <Nombre libelle="Valable (jours)" max={730} valeur={t.reward.validDays} changer={(validDays) => cadeau(i, { validDays })} />
                  </div>
                  {i > 0 && <div><button type="button" className="bouton danger mini" onClick={() => setR({ ...r, tiers: r.tiers.filter((_, j) => j !== i) })}>Retirer ce palier</button></div>}
                </div>
              ))}
              {r.tiers.length < 5 && <div><button type="button" className="bouton second mini" onClick={() => setR({ ...r, tiers: [...r.tiers, palier((r.tiers.at(-1).threshold ?? 1) * 2)] })}>Ajouter un palier</button></div>}
            </fieldset>
            <fieldset className="panneau pile" style={{ border: 0 }}><h2>3. Les conditions</h2>
              <Nombre libelle="Achat minimum (FCFA)" min={0} required={false} placeholder="Aucun" valeur={r.conditions.minAmount || null} changer={(m) => poser('conditions', { minAmount: m ?? 0 })} />
              <div className="champ">Jours<div className="jours">{JOURS.map((j, i) => <label key={j}><input type="checkbox" checked={r.conditions.daysOfWeek.includes(i + 1)} onChange={(e) => poser('conditions', { daysOfWeek: e.target.checked ? [...r.conditions.daysOfWeek, i + 1].sort() : r.conditions.daysOfWeek.filter((d) => d !== i + 1) })} />{j}</label>)}</div></div>
              <label className="bascule"><span className="large"><b>Seulement à certaines heures</b></span><input type="checkbox" role="switch" checked={Boolean(fenetre)} onChange={(e) => poser('conditions', { timeWindows: e.target.checked ? [{ start: '14:00', end: '17:00' }] : [] })} /></label>
              {fenetre && <div className="deux"><Champ libelle="De" type="time" required value={fenetre.start} onChange={(e) => poser('conditions', { timeWindows: [{ ...fenetre, start: e.target.value }] })} /><Champ libelle="À" type="time" required value={fenetre.end} onChange={(e) => poser('conditions', { timeWindows: [{ ...fenetre, end: e.target.value }] })} /></div>}
              <Nombre libelle="Achats comptés par client et par jour" max={50} valeur={r.limits.maxCreditsPerClientPerDay} changer={(v) => poser('limits', { maxCreditsPerClientPerDay: v })} />
              {r.limits.maxCreditsPerClientPerDay === 1 && <small className="petit doux">Recommandé : 1 par jour. Cette limite réduit les ventes fictives. Si vous l'augmentez, c'est à vos risques.</small>}
              {r.limits.maxCreditsPerClientPerDay > 1 && <p className="petit doux">{r.limits.maxCreditsPerClientPerDay} achats par jour maximum : la limite réduit les gains supplémentaires.</p>}
              <label className="bascule"><span className="large"><b>Garder le surplus après le cadeau</b><br /><span className="petit doux">Sinon, le compteur repart de zéro.</span></span><input type="checkbox" role="switch" checked={r.cycle === 'CARRY_OVER'} onChange={(e) => setR({ ...r, cycle: e.target.checked ? 'CARRY_OVER' : 'RESET' })} /></label>
              <Champ libelle="Nom de la règle, pour vous" required minLength={2} maxLength={80} value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} />
            </fieldset>
          </div>
          <div className="panneau pile colle"><h2>Ce que verra votre client</h2>
            {complet ? <>
              <Carte commerce={{ name: commerce.merchant, color: commerce.color, sector: fiche.donnees?.sector }} programme={{ text: phrase(r), nextReward: r.tiers[0].reward.label, unit: r.counter.type, value: Math.floor(r.tiers[0].threshold * 0.6), next: r.tiers[0].threshold }} />
              <div><h3>Un client fait trois achats</h3>{simuler(r, achats).map((e, i) => <div key={i} className="rangee entre"><span>{fcfa(e.montant)}</span><b>{e.gain ? unites(e.gain, r.counter.type) : 'rien, sous le minimum'}{e.cadeaux.length > 0 && `, puis ${e.cadeaux.join(' et ')}`}</b></div>)}</div>
              {cout !== null && <p className="panneau sable">Cette règle vous coûte au plus {String(cout).replace('.', ',')} % des achats de vos clients fidèles, si tous sont du même montant.</p>}
            </> : <p className="doux">{r.conditions.daysOfWeek.length ? 'Remplissez toutes les cases pour voir la carte.' : 'Choisissez au moins un jour.'}</p>}
            {erreur && <p className="erreur" role="alert">{erreur}</p>}
            <button className="bouton" disabled={!complet || occupe}>{occupe ? 'Un instant…' : 'Publier la règle'}</button>
          </div>
        </div>
      </Page>
    </form>
  )
}
