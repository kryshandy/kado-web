import { useCallback, useEffect, useRef, useState } from 'react'
import { appeler, horsReseau } from '../coeur/api'
import { autoriserCaisse, caisseDe, envoyerVentes, oublierVente, vendreHorsLigne, ventesDe } from '../coeur/horsligne'
import { Bouton, Champ, Etiquette, Fenetre, Formulaire, Liste, Qr, useLecture } from '../interface/communs'
import { Coque } from '../interface/Coque'
import { fcfa, phrase, quand, souder, unites } from '../interface/formats'
import { Icone } from '../interface/icones'
import { Noeud } from '../interface/papier'
import { Scanner } from '../interface/Scanner'
import { useSession } from '../session'

const GERANTS = ['MANAGER', 'OWNER']

function Pave({ montant, changer }) {
  const taper = (t) => changer((m) => (t === '' ? Math.floor(m / 10) : Math.min(Number(`${m}${t}`), 10_000_000)))
  const dernier = useRef(taper)
  useEffect(() => { dernier.current = taper })
  useEffect(() => { // sur un ordinateur, la caissière tape au clavier
    const touche = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest?.('input, select, textarea')) return
      if (/^\d$/.test(e.key)) dernier.current(e.key)
      else if (e.key === 'Backspace') dernier.current('')
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [])
  return (
    <div className="pave">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((t) => <button type="button" key={t} onClick={() => taper(t)}>{t}</button>)}
      <button type="button" aria-label="Effacer le dernier chiffre" onClick={() => taper('')} disabled={!montant}><Icone nom="effacer" /></button>
    </div>
  )
}

const ETAT = { A_ENVOYER: ['À envoyer', 'attention'], ENVOYEE: ['Envoyée', 'ok'], REFUSEE: ['Refusée', 'non'] }

function Ventes({ ventes, recharger, envoyer }) {
  return (
    <div className="pile">
      <Bouton onClick={envoyer} disabled={!ventes.some((v) => v.etat === 'A_ENVOYER')}>Envoyer maintenant</Bouton>
      <div>{ventes.map((v) => (
        <div key={`${v.caisse}${v.n}`} className="rangee">
          <div className="large"><b>{fcfa(v.montant)}</b><p className="petit doux">Vente n° {v.n}, {quand(v.moment * 1000)}{v.client ? ', client scanné' : ''}</p>{v.resultat?.message && <p className="petit erreur">{v.resultat.message}</p>}</div>
          <Etiquette genre={ETAT[v.etat][1]}>{ETAT[v.etat][0]}</Etiquette>
          {v.etat === 'REFUSEE' && <Bouton genre="second mini" onClick={async () => { await oublierVente(v); await recharger() }}>J’ai vu</Bouton>}
        </div>
      ))}</div>
    </div>
  )
}

export default function Caisse() {
  const { commerce } = useSession()
  return <Coque espace="caisse" genre="caisse" retour={commerce.role === 'CASHIER' ? null : commerce.role === 'SUPERVISOR' ? '/commerce/operations' : '/commerce'}><Guichet key={commerce.merchantId} /></Coque>
}

function Guichet() {
  const { commerce, enLigne, annoncer } = useSession()
  const [montant, setMontant] = useState(0)
  const [caisse, setCaisse] = useState(undefined)
  const [ventes, setVentes] = useState([])
  const [vue, setVue] = useState(null) // { type: 'ticket' | 'client' | 'cadeau' | 'credite' | 'remettre', … }
  const id = commerce.merchantId

  const achat = useRef(null) // même identifiant si on recommence après une coupure : jamais compté deux fois

  const recharger = useCallback(async () => { setCaisse(await caisseDe(id)); setVentes(await ventesDe(id)) }, [id])
  const envoyer = useCallback(async () => {
    await envoyerVentes(id)
    await recharger()
  }, [id, recharger])

  useEffect(() => {
    recharger()
    const essayer = () => envoyer().catch(() => {}) // la file reste intacte, on réessaie plus tard
    essayer()
    const minuterie = setInterval(essayer, 30_000)
    window.addEventListener('online', essayer)
    return () => { clearInterval(minuterie); window.removeEventListener('online', essayer) }
  }, [id, recharger, envoyer])

  const attente = ventes.filter((v) => v.etat === 'A_ENVOYER').length
  const refus = ventes.filter((v) => v.etat === 'REFUSEE').length
  const fini = () => { achat.current = null; setVue(null); setMontant(0); recharger() }

  const signerVente = async (client) => {
    if (!caisse) throw new Error(GERANTS.includes(commerce.role) ? 'Autorisez d’abord cet appareil à travailler sans réseau.' : 'Cet appareil n’est pas encore autorisé sans réseau. Demandez au gérant.')
    if (montant > commerce.maxAmount) throw new Error(`Votre limite est de ${fcfa(commerce.maxAmount)}. Demandez à un responsable.`)
    return vendreHorsLigne({ commerce: id, montant, matricule: commerce.code, client })
  }
  const encaisser = async () => {
    if (enLigne) {
      try {
        const { ticketId, qrUrl, expiresAt } = await appeler('POST', '/cashier/tickets', { amount: montant }, caisse ? 4000 : undefined)
        return setVue({ type: 'ticket', id: ticketId, qr: qrUrl, fin: `Valable jusqu’à ${new Date(expiresAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.` })
      } catch (e) {
        if (!horsReseau(e)) throw e
        if (!caisse) throw new Error(`${e.message} Pour vendre pendant une coupure, autorisez d’abord cet appareil à travailler sans réseau.`)
      }
    }
    const vente = await signerVente()
    await recharger()
    setVue({ type: 'ticket', qr: `${window.location.origin}/q#${vente.jeton}`, fin: 'Sans réseau : le client a 3 jours pour l’ajouter.' })
  }
  const clientScanne = async ({ jeton }) => {
    try {
      if (!caisse && enLigne) { // compte du caissier seul : le serveur enregistre la vente
        achat.current ??= crypto.randomUUID()
        const resultat = await appeler('POST', '/cashier/credits', { id: achat.current, amount: montant, client: jeton })
        annoncer(null) // un ancien « Le réseau a coupé » contredirait la réussite
        return setVue({ type: 'credite', vente: { etat: 'ENVOYEE', montant, resultat } })
      }
      const vente = await signerVente(jeton)
      await envoyer().catch(() => {})
      const envoyee = (await ventesDe(id)).find((v) => v.n === vente.n && v.caisse === vente.caisse)
      setVue({ type: 'credite', vente: envoyee })
    } catch (e) {
      if (e.code === 'TICKET_USED') achat.current = null // l'achat du client précédent avait bien été compté
      annoncer(e.code === 'TICKET_USED' ? 'L’achat du client précédent était déjà compté. Scannez de nouveau ce client.' : horsReseau(e) ? 'Le réseau a coupé. Scannez de nouveau le client : l’achat ne sera compté qu’une fois.' : e.message)
      setVue(null)
    }
  }
  const cadeauScanne = async ({ jeton }) => {
    try {
      setVue({ type: 'remettre', cadeau: await appeler('POST', '/cashier/rewards', { token: jeton }, 70_000) })
    } catch (e) {
      annoncer(horsReseau(e) ? 'Remettre un cadeau demande du réseau, pour qu’il ne serve qu’une fois. S’il était déjà scanné, il revient dans 10 minutes.' : e.message)
      setVue(null)
    }
  }

  if (vue?.type === 'ticket') return (
    <Ticket vue={vue} montant={montant} fini={fini} />
  )
  if (vue?.type === 'credite') {
    const { etat, resultat } = vue.vente
    return (
      <div className="pile">
        {etat === 'REFUSEE' ? <Bilan titre="Points non ajoutés" detail={resultat.message} />
          : etat === 'ENVOYEE' ? <Bilan reussi titre={bilanGain(resultat)} detail={`Achat de ${fcfa(vue.vente.montant)}`} />
            : <Bilan titre="Vente gardée" detail="Kado la vérifiera au retour du réseau. Les points ne sont pas encore comptés." />}
        <button type="button" className="bouton" onClick={fini}>Client suivant</button>
      </div>
    )
  }
  if (vue?.type === 'remettre') return (
    <Remise id={vue.cadeau.rewardId} cadeau={vue.cadeau.reward} depart={montant} fini={fini} />
  )
  if (vue) return (
    <div className="pile"><div className="ligne"><button type="button" className="rond" aria-label="Retour" onClick={() => setVue(null)}><Icone nom="gauche" /></button><h1>{vue.type === 'client' ? `Code du client, ${fcfa(montant)}` : 'Code du cadeau'}</h1></div>
      {vue.type === 'client' ? <Scanner types={['C']} lu={clientScanne} consigne="Le client ouvre Kado, puis « Mon code »." /> : <Scanner types={['R']} lu={cadeauScanne} consigne="Le client ouvre son cadeau et vous montre le code." />}
    </div>
  )

  return (
    <div className="pile">
      {commerce.status !== 'ACTIVE' && <p className="panneau sable">{commerce.status === 'PENDING' ? 'Kado vérifie encore votre dossier. Vous pourrez donner des points après l’accord.' : 'Ce commerce ne peut pas donner de points pour le moment.'}</p>}
      {attente + refus > 0 && <button type="button" className="panneau sable ligne" onClick={() => setVue(null) || document.getElementById('ventes').showModal()}><Icone nom="synchro" /><span className="large" style={{ textAlign: 'left' }}>{[attente && `${attente} vente${attente > 1 ? 's' : ''} à envoyer`, refus && `${refus} refusée${refus > 1 ? 's' : ''}`].filter(Boolean).join(', ')}</span><Icone nom="droite" /></button>}
      <dialog id="ventes" aria-label="Ventes gardées"><div className="pile"><div className="ligne entre"><h2>Ventes gardées</h2><form method="dialog"><button className="bouton second mini">Fermer</button></form></div><Ventes ventes={ventes} recharger={recharger} envoyer={envoyer} /></div></dialog>
      <div className="panneau centre ajuste"><h1 className="doux" style={{ font: 'inherit' }}>Montant de l’achat</h1><p className="chiffre" style={{ '--n': fcfa(montant).length }} aria-live="polite">{fcfa(montant)}</p></div>
      <Pave montant={montant} changer={(m) => { achat.current = null; setMontant(m) }} />
      <Bouton genre="accent" disabled={!montant} onClick={encaisser}><Icone nom="qr" />Afficher le code</Bouton>
      <div className="ligne plie">
        <button type="button" className="bouton second large" disabled={!montant} onClick={() => setVue({ type: 'client' })}><Icone nom="scanner" />Scanner le client</button>
        <button type="button" className="bouton second large" onClick={() => setVue({ type: 'cadeau' })}><Icone nom="cadeau" />Remettre un cadeau</button>
      </div>
      {caisse === undefined && GERANTS.includes(commerce.role) && <Autoriser commerce={id} pret={setCaisse} />}
      {caisse && <p className="petit doux centre">Caisse « {caisse.nom} », prête sans réseau.</p>}
    </div>
  )
}

const bilanGain = ({ programs, client }) => {
  const gain = programs?.find((p) => p.gained > 0)
  return gain ? `${unites(gain.gained, gain.unit)} pour ${client ?? 'le client'}` : 'Achat enregistré, sans point'
}

/** Un résultat lisible à un mètre. */
const Bilan = ({ titre, detail, reussi }) => <div className={`bilan ${reussi ? 'reussi' : ''}`} role="status"><Icone nom={reussi ? 'coche' : 'alerte'} taille={48} /><h1>{titre}</h1><p>{detail}</p></div>

/** Interroge le serveur toutes les trois secondes, jusqu'à ce que « lire » rende une réponse. */
function useSuivi(actif, lire) {
  const [reponse, setReponse] = useState(null)
  const dernier = useRef(lire)
  useEffect(() => { dernier.current = lire })
  const verifier = useCallback(async () => {
    const r = await dernier.current().catch(() => null) // sans réseau, on réessaie au tour suivant
    if (r) { setReponse(r); navigator.vibrate?.(60) }
    return r
  }, [])
  useEffect(() => {
    if (!actif || reponse) return
    const minuterie = setInterval(() => document.visibilityState === 'visible' && verifier(), 3000)
    return () => clearInterval(minuterie)
  }, [actif, reponse, verifier])
  return [reponse, verifier]
}

function Ticket({ vue, montant, fini }) {
  const { annoncer } = useSession()
  const [passe, setPasse] = useState(false)
  useEffect(() => {
    if (!vue.id) return
    const m = setTimeout(() => setPasse(true), 10 * 60_000) // compté ici : l'horloge de la caisse peut être fausse
    return () => clearTimeout(m)
  }, [vue.id])
  const [recu, verifier] = useSuivi(Boolean(vue.id), async () => {
    const apres = passe // seule une réponse demandée après l'échéance prouve que personne n'a scanné à temps
    const t = await appeler('GET', `/cashier/tickets/${vue.id}`)
    return (t.used || apres) && t
  })
  const annuler = async () => {
    try {
      await appeler('DELETE', `/cashier/tickets/${vue.id}`)
    } catch (e) {
      if (e.code === 'TICKET_USED') return verifier() // le client a été plus rapide : on montre son bilan
      throw horsReseau(e) ? new Error('Pas de réseau. Le code s’arrête seul au bout de 10 minutes.') : e
    }
    annoncer('Code annulé. Il ne donne plus rien.')
    fini()
  }
  if (recu?.used) return <div className="pile"><Bilan reussi titre={bilanGain(recu)} detail={`Achat de ${fcfa(montant)}`} /><button type="button" className="bouton" onClick={fini}>Client suivant</button></div>
  if (passe) return (
    <div className="pile">
      {recu ? <Bilan titre="Ce code a expiré" detail="Personne ne l’a scanné. Tapez de nouveau le montant pour en afficher un autre." />
        : <Bilan titre="Vérification en attente" detail="Le client a peut-être scanné à temps. Attendez le réseau avant de refaire un code." />}
      <button type="button" className="bouton" onClick={fini}>Revenir à la caisse</button>
    </div>
  )
  return (
    <div className="pile centre"><h1>Faites scanner ce code</h1><p className="chiffre">{fcfa(montant)}</p><Qr contenu={vue.qr} titre="Code du ticket à scanner par le client" /><p className="doux">{vue.fin}</p>
      {vue.id && <p role="status"><b>En attente du scan du client…</b></p>}
      <button type="button" className="bouton" onClick={fini}>Client suivant</button>
      {vue.id && <Bouton genre="danger" onClick={annuler}>Annuler ce code</Bouton>}
    </div>
  )
}

/** Un cadeau à remettre. Kado calcule la remise, et se ferme tout seul si le client confirme de son côté. */
function Remise({ id, cadeau, depart, fini }) {
  const [achat, setAchat] = useState(depart || '')
  const [remis, setRemis] = useState(false)
  const [suivi] = useSuivi(!remis, async () => { const r = await appeler('GET', `/cashier/rewards/${id}`); return r.status !== 'RESERVED' && r })
  const { type, value, label, maxDiscountAmount: plafond } = cadeau
  const remise = type === 'PERCENT_DISCOUNT' && achat > 0 ? Math.min(Math.floor((achat * value) / 100), plafond ?? Infinity) : null
  if (suivi && suivi.status !== 'USED' && !remis) return <div className="pile"><Bilan titre="Cadeau plus réservé" detail="Les 10 minutes sont passées. Scannez de nouveau le code du client." /><button type="button" className="bouton" onClick={fini}>Revenir à la caisse</button></div>
  if (remis || suivi) return <div className="pile"><Bilan reussi titre={phrase(label)} detail="Ce cadeau est utilisé. Il ne peut plus servir." /><button type="button" className="bouton" onClick={fini}>Client suivant</button></div>
  return (
    <div className="pile centre"><Noeud taille={120} contour="var(--sur-orange)" /><h1>{souder(phrase(label))}</h1>
      {plafond && <p><b>Remise maximum : {fcfa(plafond)}</b></p>}
      {type === 'PERCENT_DISCOUNT' && <Champ libelle="Montant de l’achat, en FCFA" type="number" min={0} max={10_000_000} value={achat} onChange={(e) => setAchat(Number(e.target.value) || '')} />}
      {remise !== null && <div className="panneau menthe plein"><p className="rangee entre"><span>Remise</span><b>{fcfa(remise)}</b></p><p className="rangee entre"><span>À payer</span><b className="chiffre">{fcfa(achat - remise)}</b></p></div>}
      <p className="doux">Il est réservé pendant 10 minutes.</p>
      <Bouton genre="accent" onClick={async () => { await appeler('POST', `/cashier/rewards/${id}/deliver`); setRemis(true) }}>Cadeau remis au client</Bouton>
      <Bouton genre="second" onClick={async () => { await appeler('DELETE', `/cashier/rewards/${id}`).catch(() => {}); fini() }}>Pas maintenant</Bouton>
    </div>
  )
}

function Autoriser({ commerce, pret }) {
  const [ouvert, setOuvert] = useState(false)
  const magasins = useLecture('/merchant/stores').donnees ?? []
  return (
    <>
      <button type="button" className="rangee panneau" onClick={() => setOuvert(true)}><Icone nom="horsligne" /><span className="large"><b>Travailler sans réseau</b><br /><span className="petit doux">Autorisez cet appareil une fois, il pourra continuer pendant les coupures.</span></span><Icone nom="droite" /></button>
      {ouvert && <Fenetre titre="Autoriser cet appareil" fermer={() => setOuvert(false)}>
        <p>Il pourra donner des tickets au nom de votre commerce. Vous pouvez le bloquer à tout moment dans « Caisses ».</p>
        <Formulaire libelle="Autoriser" envoyer={async ({ nom, magasin }) => { pret(await autoriserCaisse(commerce, nom, magasin)); setOuvert(false) }}>
          <Champ nom="nom" libelle="Nom de cet appareil" placeholder="Comptoir" required minLength={2} maxLength={60} autoFocus />
          {magasins.length > 1 && <Liste nom="magasin" libelle="Établissement" options={magasins.map((s) => [s.id, s.name])} />}
        </Formulaire>
      </Fenetre>}
    </>
  )
}
