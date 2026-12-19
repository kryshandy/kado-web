import { useState } from 'react'
import { appeler } from '../coeur/api'
import { useSession } from '../session'
import { Bouton, Champ, Etiquette, Fenetre, Formulaire, Lecture, Motif, Tableau, useLecture } from './communs'
import { quand } from './formats'

export function ClesApi({ base, avecCommerce, peutBloquer = true }) {
  const cles = useLecture(base)
  const [cible, setCible] = useState(null)
  return (
    <Lecture de={cles}>{(liste) => (
      <>
        <Tableau colonnes={['Nom', ...(avecCommerce ? ['Commerce'] : []), 'Magasin', 'Clé', 'Dernier appel', 'État', '']} vide="Aucune clé pour le moment." lignes={liste.map((c) => ({
          cle: c.id, cellules: [<b key="n">{c.label}</b>, ...(avecCommerce ? [c.merchant] : []), c.store, <code key="p">{c.prefix}…</code>, quand(c.lastUsedAt), <Etiquette key="e" genre={c.revokedAt ? 'non' : 'ok'}>{c.revokedAt ? 'Bloquée' : 'Active'}</Etiquette>,
            peutBloquer && !c.revokedAt && <button key="b" type="button" className="bouton danger mini" onClick={() => setCible(c)}>Bloquer</button>],
        }))} />
        {cible && <Motif titre={`Bloquer la clé « ${cible.label} » ?`} effet="Le logiciel ne pourra plus envoyer de ventes à Kado. La facturation du magasin, elle, continue normalement." libelle="Bloquer la clé" fermer={() => setCible(null)} envoyer={async (reason) => { await appeler('POST', `${base}/${cible.id}/revoke`, { reason }); await cles.recharger() }} />}
      </>
    )}</Lecture>
  )
}

/** Création. La clé n'est visible qu'ici, une seule fois : le serveur n'en garde qu'une empreinte. */
export function CleApi({ base, commerces, magasins, fermer }) {
  const { annoncer } = useSession()
  const [secret, setSecret] = useState(null)
  const choix = magasins?.map((s) => [s.id, s.name]) ?? commerces.flatMap((c) => c.stores.map((s) => [s.id, `${c.name}, ${s.name}`]))
  return (
    <Fenetre titre={secret ? 'Copiez la clé maintenant' : 'Nouvelle clé API'} fermer={fermer}>
      {secret ? <>
        <p>Elle ne sera plus jamais affichée. Donnez-la seulement à la personne qui installe le logiciel, et jamais par un groupe de discussion.</p>
        <code className="panneau menthe" style={{ overflowWrap: 'anywhere' }}>{secret}</code>
        <Bouton onClick={async () => { await navigator.clipboard.writeText(secret); annoncer('Clé copiée.') }}>Copier</Bouton>
      </> : (
        <Formulaire libelle="Créer la clé" envoyer={async (c) => setSecret((await appeler('POST', base, c)).secret)}>
          <Champ libelle="Magasin"><select name="storeId" required>{choix.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Champ>
          <Champ nom="label" libelle="Nom de la clé" placeholder="Logiciel de caisse, Essos" required minLength={2} maxLength={60} />
        </Formulaire>
      )}
    </Fenetre>
  )
}
