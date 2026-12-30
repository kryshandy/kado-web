import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { copieDe, horsReseau, lireAvecCopie } from '../coeur/api'
import { useSession } from '../session'
import { Icone } from './icones'
import { quand } from './formats'

/**
 * Lit une adresse de l'API. Sans réseau, rend la dernière copie gardée sur l'appareil.
 * « copie » la montre dès l'ouverture : réservé aux pages sans formulaire, qui garderait les anciennes valeurs.
 */
export function useLecture(chemin, { toutes, copie } = {}) {
  const { moi } = useSession()
  const [etat, setEtat] = useState({ chargement: true })
  const compte = moi?.id ?? 'public'
  const recharger = useCallback(async () => {
    try {
      const { donnees, date } = await lireAvecCopie(chemin, compte)
      setEtat({ donnees, date })
    } catch (erreur) {
      setEtat((avant) => ({ ...avant, chargement: false, erreur }))
    }
  }, [chemin, compte])
  useEffect(() => {
    if (copie) copieDe(chemin, compte).then((c) => c && setEtat((avant) => (avant.chargement ? { donnees: c.donnees, date: c.date, enCours: true } : avant))).catch(() => {})
    recharger()
    const revient = () => recharger()
    window.addEventListener('online', revient)
    window.addEventListener('cartes', revient)
    const minuterie = toutes && setInterval(() => document.visibilityState === 'visible' && recharger(), toutes)
    return () => { window.removeEventListener('online', revient); window.removeEventListener('cartes', revient); clearInterval(minuterie) }
  }, [recharger, toutes, copie, chemin, compte])
  // Serveur endormi ou réseau faible : la page se remet à jour seule, sans attendre que le client la recharge.
  const vieux = Boolean(etat.date && !etat.enCours) || horsReseau(etat.erreur)
  useEffect(() => {
    if (!vieux) return
    const essai = setInterval(() => document.visibilityState === 'visible' && navigator.onLine && recharger(), 12_000)
    return () => clearInterval(essai)
  }, [vieux, recharger])
  return { ...etat, recharger }
}

/** Affiche l'attente, l'erreur ou le contenu, de la même façon partout. */
export function Lecture({ de, children }) {
  if (de.donnees === undefined) {
    if (de.chargement) return <p className="doux" role="status">Chargement…</p>
    return (
      <div className="panneau pile-s">
        <p>{!horsReseau(de.erreur) ? de.erreur.message : navigator.onLine ? 'Kado met du temps à répondre. Cette page s’ouvrira toute seule, dans une minute au plus.' : 'Cette page a besoin du réseau la première fois.'}</p>
        <div><Bouton genre="second mini" onClick={de.recharger}>Réessayer</Bouton></div>
      </div>
    )
  }
  return (
    <>
      {de.date && <p className={`etiquette attention ${de.enCours ? 'tardif' : ''}`}><Icone nom={de.enCours ? 'synchro' : 'horsligne'} taille={18} />{de.enCours || navigator.onLine ? 'Mise à jour en cours, données du' : 'Sans réseau, données du'} {quand(de.date)}</p>}
      {children(de.donnees.results ?? de.donnees, de.donnees)}
    </>
  )
}

/** Bouton qui attend la fin de son action et montre l'erreur s'il y en a une. */
const useLongueur = (occupe, ms) => {
  const [long, setLong] = useState(false)
  useEffect(() => {
    if (!occupe) return
    const m = setTimeout(() => setLong(true), ms)
    return () => { clearTimeout(m); setLong(false) }
  }, [occupe, ms])
  return long
}

export function Bouton({ genre = '', onClick, children, disabled, ...reste }) {
  const [occupe, setOccupe] = useState(false)
  const long = useLongueur(occupe, 700)
  const { annoncer } = useSession()
  const agir = onClick && (async (e) => {
    setOccupe(true)
    try {
      await onClick(e)
    } catch (erreur) {
      annoncer(erreur.message)
    } finally {
      setOccupe(false)
    }
  })
  return <button type={onClick ? 'button' : 'submit'} className={`bouton ${genre}`} onClick={agir} disabled={disabled || occupe} {...reste}>{long ? 'Un instant…' : children}</button>
}

const premierDetail = (d) => (d == null ? '' : typeof d === 'string' ? d : premierDetail(Object.values(d)[0]))

/** Formulaire : envoie, montre le refus sous les champs, garde ce qui est saisi. */
export function Formulaire({ envoyer, children, libelle, genre = 'plein' }) {
  const [erreur, setErreur] = useState(null)
  const [occupe, setOccupe] = useState(false)
  const lent = useLongueur(occupe, 5000)
  const soumettre = async (e) => {
    e.preventDefault()
    setOccupe(true)
    setErreur(null)
    try {
      await envoyer(Object.fromEntries(new FormData(e.target)))
    } catch (refus) {
      setErreur(`${refus.message} ${premierDetail(refus.details)}`)
    } finally {
      setOccupe(false)
    }
  }
  return (
    <form className="pile" onSubmit={soumettre}>
      {children}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {lent && <p className="doux" role="status">Kado se réveille. Cela peut prendre une minute, ne fermez pas la page.</p>}
      <button className={`bouton ${genre}`} disabled={occupe}>{occupe ? 'Un instant…' : libelle}</button>
    </form>
  )
}

export const Champ = ({ nom, libelle, aide, children, ...reste }) => (
  <label className="champ">{libelle}{children ?? <input name={nom} {...reste} />}{aide && <small>{aide}</small>}</label>
)
/** Liste de choix dont le texte passe à la ligne : un <select> seul coupe les noms longs. */
export function Choisir({ children, onChange, ...reste }) {
  const ref = useRef(null)
  const [texte, setTexte] = useState('')
  const relire = () => setTexte(ref.current.selectedOptions[0]?.text ?? '')
  useLayoutEffect(relire) // après chaque rendu : la valeur ou les options peuvent venir d'ailleurs
  return <span className="choisir"><span aria-hidden="true">{texte}</span><select ref={ref} onChange={(e) => { onChange?.(e); relire() }} {...reste}>{children}</select></span>
}
export const Liste = ({ nom, libelle, options, ...reste }) => (
  <Champ libelle={libelle}><Choisir name={nom} {...reste}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Choisir></Champ>
)

export function Fenetre({ titre, fermer, children }) {
  const ref = useRef(null)
  const champ = useRef(null)
  useEffect(() => {
    ref.current.showModal() // le navigateur choisirait « Fermer » : Entrée fermerait la fenêtre
    champ.current.querySelector('input:not([type=hidden]), select, textarea')?.focus()
  }, [])
  return (
    <dialog ref={ref} onClose={fermer} aria-label={titre}>
      <div className="pile">
        <div className="ligne entre"><h2>{titre}</h2><button type="button" className="bouton second mini" onClick={() => ref.current.close()}>Fermer</button></div>
        <div ref={champ} className="pile">{children}</div>
      </div>
    </dialog>
  )
}

/** Toute action sensible passe ici : on explique l'effet et on demande pourquoi. */
export const Motif = ({ titre, effet, libelle, fermer, envoyer }) => (
  <Fenetre titre={titre} fermer={fermer}>
    <p>{effet}</p>
    <Formulaire libelle={libelle} envoyer={async ({ reason }) => { await envoyer(reason); fermer() }}>
      <Champ nom="reason" libelle="Pourquoi ?" aide="Votre nom et ce motif restent dans le journal." required minLength={10} maxLength={200} autoFocus />
    </Formulaire>
  </Fenetre>
)

export const Etiquette = ({ genre = '', children }) => <span className={`etiquette ${genre}`}>{children}</span>
export const Vide = ({ titre, children }) => <div className="panneau pile-s"><h2>{titre}</h2><div className="doux">{children}</div></div>
export const Page = ({ titre, sous, action, children }) => (
  <div className="pile">
    <div className="ligne entre plie"><div className="large"><h1>{titre}</h1>{sous && <p className="doux">{sous}</p>}</div>{action}</div>
    {children}
  </div>
)
export const Chiffre = ({ nom, valeur, aide }) => <div><p className="doux petit">{nom}</p><p className="chiffre">{valeur}</p>{aide && <p className="petit doux">{aide}</p>}</div>

export function Tableau({ colonnes, lignes, vide = 'Rien pour le moment.' }) {
  if (!lignes.length) return <p className="panneau doux">{vide}</p>
  return (
    <div className="panneau tableau" tabIndex={0} role="region" aria-label={colonnes[0]}>
      {/* Les rôles restent écrits : en fiches, le CSS retire au tableau son sens pour les lecteurs d'écran. */}
      <table role="table">
        <thead role="rowgroup"><tr role="row">{colonnes.map((c, i) => <th key={i} role="columnheader" scope="col">{c}</th>)}</tr></thead>
        <tbody role="rowgroup">{lignes.map(({ cle, cellules }) => <tr key={cle} role="row">{cellules.map((c, i) => <td key={i} role="cell" data-nom={colonnes[i]}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export function Qr({ contenu, titre }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    // Le SVG vient de la bibliothèque, qui n'y écrit que des carrés : jamais le texte reçu.
    QRCode.toString(contenu, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#12211b' } }).then(setSvg)
  }, [contenu])
  return <div className="qr" role="img" aria-label={titre} dangerouslySetInnerHTML={{ __html: svg }} />
}
