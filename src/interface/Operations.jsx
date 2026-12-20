import { useState } from 'react'
import { appeler } from '../coeur/api'
import { useSession } from '../session'
import { Bouton, Etiquette, Lecture, Motif, Tableau, useLecture } from './communs'
import { fcfa, quand, unites } from './formats'

const PAR_PAGE = 50

/** Liste paginée, commune au commerçant et à l'équipe Kado. */
export function Pagine({ chemin, children }) {
  const [debut, setDebut] = useState(0)
  const lecture = useLecture(`${chemin}${chemin.includes('?') ? '&' : '?'}limit=${PAR_PAGE}&offset=${debut}`)
  return (
    <Lecture de={lecture}>{(lignes, { count, next }) => (
      <>
        {children(lignes, lecture.recharger)}
        {count > PAR_PAGE && <div className="ligne entre"><Bouton genre="second mini" disabled={!debut} onClick={() => setDebut(debut - PAR_PAGE)}>Précédents</Bouton><span className="petit doux">{debut + 1} à {debut + lignes.length} sur {count}</span><Bouton genre="second mini" disabled={!next} onClick={() => setDebut(debut + PAR_PAGE)}>Suivants</Bouton></div>}
      </>
    )}</Lecture>
  )
}

export function Operations({ base, peutCorriger, avecCommerce }) {
  const { annoncer } = useSession()
  const [cible, setCible] = useState(null)
  return (
    <Pagine chemin={`${base}/transactions`}>{(lignes, recharger) => (
      <>
        <Tableau colonnes={['Moment', ...(avecCommerce ? ['Commerce'] : []), 'Client', 'Montant', 'Gain', 'Par', 'État', '']} lignes={lignes.map((t) => ({
          cle: t.id,
          cellules: [
            quand(t.occurredAt), ...(avecCommerce ? [t.merchant] : []), `n° ${t.clientNumber}`, <b key="m">{fcfa(t.amount)}</b>,
            t.gains.map((g) => unites(g.value, g.unit)).join(', ') || 'aucun', t.cashier ? `matricule ${t.cashier}` : '',
            t.kind === 'REVERSAL' ? <Etiquette genre="longue">Annulation{t.reason && ` : ${t.reason}`}</Etiquette> : t.reversed ? <Etiquette>Annulé</Etiquette> : <Etiquette genre="ok">{t.offline ? 'Crédité, hors ligne' : 'Crédité'}</Etiquette>,
            peutCorriger && t.kind === 'GAIN' && !t.reversed && <button type="button" className="bouton second mini" onClick={() => setCible(t)}>Annuler</button>,
          ],
        }))} vide="Aucun achat pour le moment." />
        {cible && <Motif titre="Annuler cet achat ?" effet={`Les points de cet achat de ${fcfa(cible.amount)} sont retirés. L’achat reste visible, avec son annulation.`} libelle="Annuler l’achat" fermer={() => setCible(null)}
          envoyer={async (reason) => { await appeler('POST', `${base}/transactions/${cible.id}/reverse`, { reason }); annoncer('Achat annulé.'); await recharger() }} />}
      </>
    )}</Pagine>
  )
}
