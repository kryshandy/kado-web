import { Link, Navigate, Route, Routes } from 'react-router'
import { useState } from 'react'
import { appeler } from '../../coeur/api'
import { caisseDe } from '../../coeur/horsligne'
import { Carte } from '../../interface/Carte'
import { Champ, Chiffre, Bouton, Etiquette, Fenetre, Formulaire, Lecture, Liste, Motif, Page, Tableau, Vide, useLecture } from '../../interface/communs'
import { Coque } from '../../interface/Coque'
import { ETATS, OFFRES, ROLES, SECTEURS, fcfa, jour, nombre, quand } from '../../interface/formats'
import { Icone } from '../../interface/icones'
import { Operations, Pagine } from '../../interface/Operations'
import { useSession } from '../../session'
import { FicheMagasin } from './Position'
import Logiciel from './Logiciel'
import { Editeur, Regles } from './Regles'

const CAISSE = { vers: '/caisse', nom: 'Caisse', icone: 'caisse', fort: true }
const OPERATIONS = { vers: '/commerce/operations', nom: 'Achats', icone: 'recu' }
const LIENS = {
  SUPERVISOR: [OPERATIONS, CAISSE],
  MANAGER: [{ vers: '/commerce', nom: 'Tableau', icone: 'graphique', exact: true }, CAISSE, { vers: '/commerce/regles', nom: 'Règles', icone: 'cadeau' }, { vers: '/commerce/clients', nom: 'Clients', icone: 'gens' }, OPERATIONS, { vers: '/commerce/equipe', nom: 'Équipe', icone: 'profil' }, { vers: '/commerce/caisses', nom: 'Caisses', icone: 'telephone' }, { vers: '/commerce/logiciel', nom: 'Logiciel', icone: 'cle' }, { vers: '/commerce/reglages', nom: 'Réglages', icone: 'reglages' }],
}

export default function Commerce() {
  const { commerce } = useSession()
  if (commerce.role === 'CASHIER') return <Navigate to="/caisse" replace />
  const gerant = commerce.role !== 'SUPERVISOR'
  return (
    <Coque espace="commerce" liens={LIENS[gerant ? 'MANAGER' : 'SUPERVISOR']}>
      <Routes key={commerce.merchantId}>
        <Route path="operations" element={<Page titre="Achats" sous="Une erreur se corrige par une annulation : rien ne disparaît de l’historique."><Operations base="/merchant" peutCorriger /></Page>} />
        {gerant && <>
          <Route index element={<Tableau30 />} />
          <Route path="regles" element={<Regles />} />
          <Route path="regles/:id" element={<Editeur />} />
          <Route path="clients" element={<Clients />} />
          <Route path="equipe" element={<Equipe />} />
          <Route path="caisses" element={<Caisses />} />
          <Route path="logiciel" element={<Logiciel />} />
          <Route path="reglages" element={<Reglages />} />
        </>}
        <Route path="*" element={<Navigate to={gerant ? '/commerce' : '/commerce/operations'} replace />} />
      </Routes>
    </Coque>
  )
}

const ARRET = {
  REJECTED: ['Votre dossier n’a pas été accepté', 'Vous ne pouvez pas donner de points. L’équipe Kado peut vous en dire la raison.'],
  SUSPENDED: ['Votre commerce est suspendu', 'Vos clients gardent leurs points, mais vous ne pouvez plus en donner. L’équipe Kado peut vous en dire la raison.'],
  CLOSED: ['Votre commerce est fermé sur Kado', 'Il n’apparaît plus dans l’annuaire et ne donne plus de points.'],
}

function Tableau30() {
  const { commerce } = useSession()
  const stats = useLecture('/merchant/statistics')
  return (
    <Lecture de={stats}>{(s) => {
      const part = s.activeClients ? Math.round((s.returningClients / s.activeClients) * 100) : null
      const haut = Math.max(1, ...s.perDay.map((d) => d.purchases))
      return (
        <Page titre={part === null ? 'Bienvenue' : `${part} % de vos clients sont revenus`} sous="Sur les 30 derniers jours" action={<Link className="bouton accent" to="/caisse">Ouvrir la caisse</Link>}>
          {commerce.status === 'PENDING' && <p className="panneau sable">Kado vérifie votre dossier. En attendant, <Link to="/commerce/regles">préparez votre règle de fidélité</Link>.</p>}
          {ARRET[commerce.status] && <p className="panneau sable" role="alert"><b>{ARRET[commerce.status][0]}</b><br />{ARRET[commerce.status][1]}</p>}
          <div className="panneau chiffres">
            <Chiffre nom="Clients actifs" valeur={nombre(s.activeClients)} aide={`${nombre(s.clients)} carte${s.clients > 1 ? 's' : ''} au total`} />
            <Chiffre nom="Achats" valeur={nombre(s.purchases)} aide={fcfa(s.revenue)} />
            <Chiffre nom="Cadeaux utilisés" valeur={nombre(s.rewardsUsed)} aide={`sur ${nombre(s.rewardsUnlocked)} débloqué${s.rewardsUnlocked > 1 ? 's' : ''}`} />
            <Chiffre nom="À relancer" valeur={nombre(s.absentClients)} aide="absents depuis 30 jours" />
          </div>
          <section className="panneau pile"><h2>Achats par jour</h2>
            <div className="barres" role="img" aria-label={`Achats par jour, au plus ${haut} en un jour`}>{s.perDay.map((d) => <i key={d.day} style={{ height: `${(d.purchases / haut) * 100}%` }} title={`${jour(d.day)} : ${d.purchases}`} />)}</div>
            <div className="ligne entre petit doux"><span>{jour(s.perDay[0].day)}</span><span>au plus {haut} par jour</span><span>aujourd’hui</span></div>
          </section>
          <Retours />
        </Page>
      )
    }}</Lecture>
  )
}

/** Les rappels font-ils revenir ? Des totaux, jamais des noms. */
function Retours() {
  const activite = useLecture('/merchant/activity')
  return (
    <section className="panneau pile"><h2>Vos rappels font-ils revenir ?</h2>
      <Lecture de={activite}>{(a) => [['reminders', 'Rappels reçus'], ['nearby', 'Passages près du magasin']].map(([cle, nom]) => (
        <div key={cle} className="pile-s"><b>{nom}</b>{a[cle] ? <div className="chiffres"><Chiffre nom="Clients prévenus" valeur={nombre(a[cle].people)} /><Chiffre nom="Ont touché l’alerte" valeur={nombre(a[cle].opened)} /><Chiffre nom="Ont acheté sous 3 jours" valeur={nombre(a[cle].returned)} /></div>
          : <p className="petit doux">Affiché à partir de {a.minimum} clients, pour ne trahir personne.</p>}</div>
      ))}</Lecture>
      <p className="petit doux">Sur 30 jours, chez les clients qui acceptent de partager leur activité.</p>
    </section>
  )
}

function Clients() {
  return (
    <Page titre="Vos clients" sous="Chacun choisit ce qu’il partage avec vous. Les autres restent un numéro.">
      <Pagine chemin="/merchant/clients">{(clients) => (
        <Tableau colonnes={['Client', 'Téléphone', 'Anniversaire', 'Visites', 'Dernière visite']} vide="Vos clients apparaîtront au premier achat." lignes={clients.map((c) => ({
          cle: c.clientNumber, cellules: [<b key="l">{c.label}</b>, c.phone ?? <span key="t" className="doux">non partagé</span>, c.birthday ?? <span key="a" className="doux">non partagé</span>, c.visits, quand(c.lastVisit)],
        }))} />
      )}</Pagine>
    </Page>
  )
}

function Equipe() {
  const { commerce, moi } = useSession()
  const equipe = useLecture('/merchant/team')
  const magasins = useLecture('/merchant/stores').donnees ?? []
  const [ajout, setAjout] = useState(false)
  const [fiche, setFiche] = useState(null)
  const roles = Object.entries(ROLES).filter(([r]) => commerce.role === 'OWNER' || ['CASHIER', 'SUPERVISOR'].includes(r)).reverse()
  const permis = (s) => s.phone !== moi.phone && roles.some(([r]) => r === s.role)
  return (
    <Page titre="Équipe" sous="Chaque employé se connecte avec son propre téléphone. Ses limites freinent les erreurs et les abus." action={<button type="button" className="bouton" onClick={() => setAjout(true)}>Ajouter un employé</button>}>
      <Lecture de={equipe}>{(liste) => (
        <Tableau colonnes={['Nom', 'Rôle', 'Matricule', 'Limite par vente', 'Points par jour', 'État', '']} lignes={liste.map((s) => ({
          cle: s.id, cellules: [<b key="n">{s.name}</b>, ROLES[s.role], s.code, s.role === 'OWNER' ? 'sans limite' : fcfa(s.maxAmount), s.role === 'OWNER' ? 'sans limite' : nombre(s.dailyPointsCap), <Etiquette key="e" genre={s.isActive ? 'ok' : ''}>{s.isActive ? 'Actif' : 'Désactivé'}</Etiquette>, permis(s) && <button key="b" type="button" className="bouton second mini" onClick={() => setFiche(s)}>Modifier</button>],
        }))} />
      )}</Lecture>
      {ajout && <Fenetre titre="Ajouter un employé" fermer={() => setAjout(false)}>
        <Formulaire libelle="Ajouter" envoyer={async (c) => { await appeler('POST', '/merchant/team', c).catch((e) => { throw e.code === 'ALREADY_EXISTS' ? new Error('Cette personne est déjà dans votre équipe. Touchez « Modifier » sur sa ligne.') : e }); await equipe.recharger(); setAjout(false) }}>
          <Champ nom="firstName" libelle="Prénom" required maxLength={60} autoFocus />
          <Champ nom="phone" libelle="Numéro de téléphone" type="tel" placeholder="6 91 23 45 67" required />
          <Liste nom="role" libelle="Rôle" options={roles} />
          {magasins.length > 1 && <Liste nom="storeId" libelle="Établissement" options={magasins.map((s) => [s.id, s.name])} />}
        </Formulaire>
      </Fenetre>}
      {fiche && <Fenetre titre={fiche.name} fermer={() => setFiche(null)}>
        <Formulaire libelle="Enregistrer" envoyer={async (c) => { await appeler('PATCH', `/merchant/team/${fiche.id}`, { role: c.role, maxAmount: Number(c.maxAmount), dailyPointsCap: Number(c.dailyPointsCap), isActive: c.isActive === 'on' }); await equipe.recharger(); setFiche(null) }}>
          <Liste nom="role" libelle="Rôle" options={roles} defaultValue={fiche.role} />
          <Champ nom="maxAmount" libelle="Limite par vente, en FCFA" type="number" min={0} max={10000000} defaultValue={fiche.maxAmount} required />
          <Champ nom="dailyPointsCap" libelle="Points qu’il peut donner par jour" type="number" min={0} max={1000000} defaultValue={fiche.dailyPointsCap} required />
          <label className="bascule"><span className="large"><b>Accès autorisé</b></span><input type="checkbox" role="switch" name="isActive" defaultChecked={fiche.isActive} /></label>
        </Formulaire>
      </Fenetre>}
    </Page>
  )
}

function Caisses() {
  const { commerce } = useSession()
  const caisses = useLecture('/merchant/terminals')
  const [cible, setCible] = useState(null)
  return (
    <Page titre="Caisses" sous="Les appareils autorisés à donner des tickets sans réseau." action={<Link className="bouton second" to="/caisse">Autoriser cet appareil</Link>}>
      <Lecture de={caisses}>{(liste) => liste.length ? (
        <Tableau colonnes={['Appareil', 'Établissement', 'Dernier envoi hors ligne', 'État', '']} lignes={liste.map((c) => ({
          cle: c.id, cellules: [<b key="n">{c.label}</b>, c.store ?? '', quand(c.lastSyncAt), <Etiquette key="e" genre={c.revokedAt ? 'non' : 'ok'}>{c.revokedAt ? 'Bloqué' : 'Autorisé'}</Etiquette>, !c.revokedAt && <button key="b" type="button" className="bouton danger mini" onClick={() => setCible(c)}>Bloquer</button>],
        }))} />
      ) : <Vide titre="Aucun appareil autorisé"><p>Ouvrez la caisse sur l’appareil voulu, puis touchez « Travailler sans réseau ».</p></Vide>}</Lecture>
      {cible && <Motif titre={`Bloquer ${cible.label} ?`} effet="Cet appareil ne pourra plus donner de tickets sans réseau. Ses ventes pas encore envoyées seront refusées." libelle="Bloquer" fermer={() => setCible(null)}
        envoyer={async (reason) => {
          await appeler('POST', `/merchant/terminals/${cible.id}/revoke`, { reason })
          const ici = await caisseDe(commerce.merchantId)
          if (ici?.id === cible.id) await (await import('../../coeur/base')).retirer('appareils', `caisse|${commerce.merchantId}`)
          await caisses.recharger()
        }} />}
    </Page>
  )
}

function Reglages() {
  const [vu, setVu] = useState({}) // ce qui change dans le formulaire se voit aussitôt sur la carte
  const voir = (champ) => (e) => setVu((avant) => ({ ...avant, [champ]: e.target.value }))
  const { commerce, actualiser, annoncer } = useSession()
  const fiche = useLecture('/merchant')
  const magasins = useLecture('/merchant/stores')
  const [ouverte, setOuverte] = useState(null) // null : fermée ; {} : nouvel établissement
  const proprietaire = commerce.role === 'OWNER'
  return (
    <Page titre="Réglages">
      <Lecture de={fiche}>{(m) => (
        <div className="grille">
          <section className="panneau pile"><div className="ligne entre"><h2>Votre commerce</h2><Etiquette genre={ETATS[m.status][1]}>{ETATS[m.status][0]}</Etiquette></div>
            {proprietaire ? <Formulaire libelle="Enregistrer" envoyer={async (c) => { await appeler('PATCH', '/merchant', c); await actualiser(); annoncer('Enregistré.') }}>
              <Champ nom="name" libelle="Nom" defaultValue={m.name} required maxLength={100} onChange={voir('name')} />
              <Liste nom="sector" libelle="Activité" defaultValue={m.sector} options={SECTEURS.map((s) => [s, s])} onChange={voir('sector')} />
              <Champ nom="color" libelle="Couleur de la carte" type="color" defaultValue={m.color} onChange={voir('color')} />
              <Carte commerce={{ ...m, ...vu }} programme={{ unit: 'STAMPS', value: 2, next: 5, nextReward: 'votre cadeau' }} />
            </Formulaire> : <p>{m.name}, {m.sector}</p>}
          </section>
          <div className="pile">
            <section className="panneau pile-s"><h2>Offre {OFFRES[m.plan]}</h2><p className="doux">Pour changer d’offre, écrivez à l’équipe Kado. Le paiement en ligne arrive bientôt.</p></section>
            <section className="panneau"><h2>Établissements</h2><Lecture de={magasins}>{(l) => l.map((s) => <div key={s.id} className="rangee"><Icone nom="boutique" /><span className="large"><b>{s.name}</b><br /><span className="petit doux">{[s.address, s.hours, s.phone].filter(Boolean).join('. ')}</span>{s.latitude == null && <><br /><Etiquette genre="attention">Sans position</Etiquette></>}</span>{proprietaire && <button type="button" className="bouton second mini" onClick={() => setOuverte(s)}>Modifier</button>}</div>)}</Lecture>
              {proprietaire && <Bouton genre="second mini" onClick={() => setOuverte({})}>Ajouter un établissement</Bouton>}</section>
          </div>
        </div>
      )}</Lecture>
      {ouverte && <FicheMagasin magasin={ouverte.id ? ouverte : null} enregistre={magasins.recharger} fermer={() => setOuverte(null)} />}
    </Page>
  )
}
