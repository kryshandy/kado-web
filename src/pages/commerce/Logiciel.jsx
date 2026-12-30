import { useState } from 'react'
import { Link } from 'react-router'
import { appeler } from '../../coeur/api'
import { lireTableau, versVentes } from '../../coeur/fichier'
import { Bouton, Champ, Choisir, Lecture, Page, Qr, Tableau, useLecture } from '../../interface/communs'
import { CleApi, ClesApi } from '../../interface/ClesApi'
import { useSession } from '../../session'

const ETATS = { CREDITED: 'Points donnés', WAITING_CLIENT: 'Attend le client', EXPIRED: 'Trop ancien', REFUNDED: 'Retourné', REJECTED: 'Refusée' }

/** Relier un logiciel de caisse ou un ERP, sans rien changer à la facturation. */
export default function Logiciel() {
  const { commerce } = useSession()
  const magasins = useLecture('/merchant/stores')
  const [creation, setCreation] = useState(false)
  const [version, setVersion] = useState(0)
  const proprietaire = commerce.role === 'OWNER'
  return (
    <Page titre="Votre logiciel de caisse" sous="Il continue de facturer comme avant. Kado reçoit seulement le montant, l’heure et le numéro du ticket." action={<Link className="bouton second" to="/developpeurs">Guide pour votre informaticien</Link>}>
      <section className="pile"><div className="ligne entre plie"><div><h2>Il peut appeler une API</h2><p className="doux">Donnez une clé par magasin à la personne qui gère votre logiciel.</p></div>{proprietaire && <Bouton onClick={() => setCreation(true)}>Créer une clé</Bouton>}</div>
        <ClesApi key={version} base="/merchant/api-keys" peutBloquer={proprietaire} /></section>
      <Lecture de={magasins}>{(liste) => (
        <>
          <section className="pile"><div><h2>Il ne peut rien envoyer</h2><p className="doux">Affichez ce code près des caisses. Le client saisit le numéro et le montant de son ticket. Le soir, vous envoyez le fichier des ventes et les points arrivent.</p></div>
            <div className="grille"><Import magasins={liste} />
              <div className="panneau pile">{liste.map((s) => <details key={s.id}><summary>Affiche pour {s.name}</summary><Qr contenu={`${window.location.origin}/app/recu/${s.id}`} titre={`Code à afficher pour ${s.name}`} /></details>)}</div></div>
          </section>
          {creation && <CleApi base="/merchant/api-keys" magasins={liste} fermer={() => { setCreation(false); setVersion(version + 1) }} />}
        </>
      )}</Lecture>
    </Page>
  )
}

function Import({ magasins }) {
  const { annoncer } = useSession()
  const [fichier, setFichier] = useState(null)
  const [choix, setChoix] = useState({ reference: 0, amount: 1, occurredAt: '' })
  const [resultats, setResultats] = useState(null)
  const [magasin, setMagasin] = useState(magasins[0]?.id)
  const ouvrir = async (e) => {
    setResultats(null)
    const [f] = e.target.files
    if (!f) return
    // Un classeur Excel est une archive : elle commence toujours par « PK ».
    if (/\.xlsx?$/i.test(f.name) || (await f.slice(0, 2).text()) === 'PK') { e.target.value = ''; setFichier(null); return annoncer('C’est un classeur Excel. Ouvrez-le, puis « Enregistrer sous » au format CSV.') }
    setFichier(lireTableau(await f.text()))
  }
  const envoyer = async () => {
    const ventes = versVentes(fichier.lignes, choix)
    if (!ventes.length) return annoncer('Aucune ligne avec un numéro et un montant.')
    const tout = []
    for (let i = 0; i < ventes.length; i += 500) tout.push(...(await appeler('POST', '/merchant/sales/import', { storeId: magasin, sales: ventes.slice(i, i + 500) })).results)
    setResultats(tout)
    const ecartees = fichier.lignes.length - ventes.length
    if (ecartees) annoncer(`${ecartees} ligne${ecartees > 1 ? 's' : ''} sans numéro ou sans montant positif, non envoyée${ecartees > 1 ? 's' : ''}.`)
  }
  const colonne = (cle, nom, vide) => <label className="champ">{nom}<Choisir value={choix[cle]} onChange={(e) => setChoix({ ...choix, [cle]: e.target.value === '' ? '' : Number(e.target.value) })}>{vide && <option value="">{vide}</option>}{fichier.entetes.map((c, i) => <option key={i} value={i}>{c || `Colonne ${i + 1}`}</option>)}</Choisir></label>
  return (
    <div className="panneau pile"><h3>Envoyer le fichier des ventes</h3>
      {magasins.length > 1 && <label className="champ">Magasin<Choisir value={magasin} onChange={(e) => setMagasin(e.target.value)}>{magasins.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Choisir></label>}
      <Champ libelle="Fichier CSV exporté de votre logiciel" type="file" accept=".csv,.txt,text/csv" onChange={ouvrir} aide="Trois jours d’ancienneté au plus. Renvoyer le même fichier ne crée pas de doublon." />
      {fichier && <><p>{fichier.lignes.length} lignes lues. Indiquez les colonnes :</p><div className="deux">{colonne('reference', 'Numéro du ticket')}{colonne('amount', 'Montant total')}{colonne('occurredAt', 'Date et heure', 'Aujourd’hui')}</div><Bouton onClick={envoyer}>Envoyer à Kado</Bouton></>}
      {resultats && <Tableau colonnes={['Ticket', 'Résultat']} lignes={resultats.map((r, i) => ({ cle: i, cellules: [r.reference, r.message ?? ETATS[r.status]] }))} />}
    </div>
  )
}
