import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { appeler } from '../../coeur/api'
import { CleApi, ClesApi } from '../../interface/ClesApi'
import { Bouton, Champ, Chiffre, Choisir, Etiquette, Fenetre, Formulaire, Lecture, Liste, Motif, Page, Tableau, useLecture } from '../../interface/communs'
import { Coque } from '../../interface/Coque'
import { ETATS, OFFRES, fcfa, jour, nombre, quand } from '../../interface/formats'
import { Icone } from '../../interface/icones'
import { Operations, Pagine } from '../../interface/Operations'
import { useSession } from '../../session'

const TOUS = ['SUPER_ADMIN', 'COMPLIANCE', 'SUPPORT', 'FINANCE', 'READER']
const CONFORMITE = ['SUPER_ADMIN', 'COMPLIANCE']
const NOMS = { SUPER_ADMIN: 'Super administrateur', COMPLIANCE: 'Conformité', SUPPORT: 'Assistance', FINANCE: 'Finance', READER: 'Lecture' }

// Le menu n'affiche que ce que le rôle peut ouvrir ; le serveur revérifie (backend/backoffice/permissions.py).
const SECTIONS = [
  ['', 'Ensemble', 'graphique', TOUS, VueEnsemble],
  ['activite', 'Activité', 'activite', TOUS, Activite],
  ['commerces', 'Commerces', 'boutique', TOUS, Commerces],
  ['clients', 'Clients', 'gens', ['SUPER_ADMIN', 'SUPPORT'], Clients],
  ['operations', 'Opérations', 'recu', [...CONFORMITE, 'SUPPORT'], ToutesOperations],
  ['fraude', 'Fraude', 'bouclier', CONFORMITE, Fraude],
  ['appareils', 'Appareils', 'telephone', CONFORMITE, Appareils],
  ['api', 'Clés API', 'cle', CONFORMITE, Cles],
  ['equipe', 'Équipe', 'profil', ['SUPER_ADMIN'], Equipe],
  ['journal', 'Journal', 'horloge', CONFORMITE, Journal],
]

export default function Admin() {
  const { moi } = useSession()
  const visibles = SECTIONS.filter(([, , , roles]) => roles.includes(moi.adminRole))
  return (
    <Coque espace="admin" liens={visibles.map(([chemin, nom, icone]) => ({ vers: chemin ? `/admin/${chemin}` : '/admin', nom, icone, exact: !chemin }))}>
      <Routes>
        {visibles.map(([chemin, , , , Section]) => <Route key={chemin} {...(chemin ? { path: chemin } : { index: true })} element={<Section />} />)}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Coque>
  )
}

function VueEnsemble() {
  const lecture = useLecture('/admin/overview', { toutes: 60_000 })
  return (
    <Lecture de={lecture}>{(v) => {
      const afaire = [[v.pendingMerchants, 'dossier de commerce à examiner', 'dossiers de commerces à examiner', '/admin/commerces'], [v.openAlerts, 'alerte de fraude à trancher', 'alertes de fraude à trancher', '/admin/fraude']].filter(([n]) => n)
      return (
        <Page titre={afaire.length ? 'À traiter aujourd’hui' : 'Tout est à jour'}>
          {afaire.length > 0 && <div className="panneau">{afaire.map(([n, un, plusieurs, vers]) => <a key={vers} className="rangee" href={vers}><Icone nom="alerte" /><b className="large">{n} {n > 1 ? plusieurs : un}</b><Icone nom="droite" /></a>)}</div>}
          <div className="panneau chiffres"><Chiffre nom="Commerces actifs" valeur={nombre(v.activeMerchants)} /><Chiffre nom="Clients avec une carte" valeur={nombre(v.clients)} /><Chiffre nom="Achats enregistrés" valeur={nombre(v.transactions)} /></div>
        </Page>
      )
    }}</Lecture>
  )
}

const EVENEMENTS = { APP_OPENED: 'Ouvertures', REMINDER_SENT: 'Rappels reçus', REMINDER_OPENED: 'Rappels touchés', NEARBY_SENT: 'Passages signalés', NEARBY_OPENED: 'Passages touchés' }
const mois = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

function Activite() {
  const lecture = useLecture('/admin/activity')
  return (
    <Lecture de={lecture}>{(a) => {
      const haut = Math.max(1, ...a.perDay.map((d) => d.people))
      return (
        <Page titre="Activité des clients" sous={`30 derniers jours. Clients ayant donné leur accord : ${nombre(a.agreed)}`}>
          <div className="panneau chiffres"><Chiffre nom="Clients actifs" valeur={nombre(a.activePeople)} />{Object.entries(EVENEMENTS).map(([cle, nom]) => <Chiffre key={cle} nom={nom} valeur={nombre(a.totals[cle])} />)}</div>
          <section className="panneau pile"><h2>Clients actifs par jour</h2>
            <div className="barres" role="img" aria-label={`Clients actifs par jour, au plus ${haut}`}>{a.perDay.map((d) => <i key={d.day} style={{ height: `${(d.people / haut) * 100}%` }} title={`${jour(d.day)} : ${d.people} clients, ${d.reminders} rappels, ${d.nearby} passages`} />)}</div>
            <div className="ligne entre petit doux"><span>{jour(a.perDay[0].day)}</span><span>au plus {haut} par jour</span><span>aujourd’hui</span></div></section>
          <Tableau colonnes={['Mois', 'Ouvertures', 'Rappels reçus', 'Passages signalés']} vide="Les totaux se calculent chaque nuit." lignes={a.perMonth.map((m) => ({ cle: m.month, cellules: [mois.format(new Date(m.month)), nombre(m.opened), nombre(m.reminders), nombre(m.nearby)] }))} />
          <p className="petit doux">Événements détaillés gardés : {nombre(a.storedEvents)}, effacés après {a.keptDays} jours. Les totaux par mois restent. Aucune position GPS n’est enregistrée.</p>
        </Page>
      )
    }}</Lecture>
  )
}

const SUITES = { PENDING: [['ACTIVE', 'Accepter'], ['REJECTED', 'Refuser', 1]], ACTIVE: [['SUSPENDED', 'Suspendre', 1], ['CLOSED', 'Fermer', 1]], SUSPENDED: [['ACTIVE', 'Réactiver'], ['CLOSED', 'Fermer', 1]] }
const EFFETS = {
  ACTIVE: 'Le commerce apparaît dans l’annuaire et peut donner des points.', REJECTED: 'Le responsable pourra déposer un nouveau dossier.',
  SUSPENDED: 'Le commerce ne peut plus donner de points. Les clients gardent les leurs.', CLOSED: 'Cette décision ne s’annule pas. Le commerce ne peut plus donner de points.',
}

function Commerces() {
  const { moi, annoncer } = useSession()
  const [etat, setEtat] = useState('')
  const [texte, setTexte] = useState('')
  const [fiche, setFiche] = useState(null)
  const [action, setAction] = useState(null)
  const decide = CONFORMITE.includes(moi.adminRole)
  const facture = ['SUPER_ADMIN', 'FINANCE'].includes(moi.adminRole)
  const chemin = `/admin/merchants?status=${etat}&search=${encodeURIComponent(texte)}`
  return (
    <Page titre="Commerces">
      <div className="deux">
        <Formulaire libelle="Chercher" genre="second mini" envoyer={({ q }) => setTexte(q)}><Champ nom="q" libelle="Nom du commerce" type="search" /></Formulaire>
        <label className="champ" style={{ alignSelf: 'start' }}>État<Choisir value={etat} onChange={(e) => setEtat(e.target.value)}><option value="">Tous</option>{Object.entries(ETATS).map(([v, [t]]) => <option key={v} value={v}>{t}</option>)}</Choisir></label>
      </div>
      <Pagine key={chemin} chemin={chemin}>{(liste, recharger) => (
        <>
          <Tableau colonnes={['Commerce', 'Adresse', 'Clients', 'Caisses', 'Offre', 'Inscrit', 'État', '']} vide="Aucun commerce ne correspond." lignes={liste.map((m) => ({
            cle: m.id, cellules: [<div key="n" className="ligne"><span className="pastille" style={{ background: m.color }}>{m.name[0]}</span><span><b>{m.name}</b><br /><span className="petit doux">{m.sector}</span></span></div>, m.address, nombre(m.clients), m.tills, OFFRES[m.plan], jour(m.createdAt), <Etiquette key="e" genre={ETATS[m.status][1]}>{ETATS[m.status][0]}</Etiquette>,
              (decide || facture) && <button key="b" type="button" className="bouton second mini" onClick={() => setFiche(m)}>Gérer</button>],
          }))} />
          {fiche && !action && <Fenetre titre={fiche.name} fermer={() => setFiche(null)}>
            {decide && SUITES[fiche.status]?.map(([status, nom, danger]) => <button key={status} type="button" className={`bouton ${danger ? 'danger' : ''}`} onClick={() => setAction({ status, nom, effet: EFFETS[status] })}>{nom}</button>)}
            {facture && Object.entries(OFFRES).filter(([p]) => p !== fiche.plan).map(([plan, nom]) => <button key={plan} type="button" className="bouton second" onClick={() => setAction({ plan, nom: `Passer à l’offre ${nom}`, effet: 'Le changement est immédiat. La facture se règle à part pour le moment.' })}>Passer à l’offre {nom}</button>)}
          </Fenetre>}
          {action && <Motif titre={`${action.nom} : ${fiche.name}`} effet={action.effet} libelle={action.nom} fermer={() => { setAction(null); setFiche(null) }} envoyer={async (reason) => {
            await appeler('POST', `/admin/merchants/${fiche.id}/${action.plan ? 'plan' : 'status'}`, { reason, ...(action.plan ? { plan: action.plan } : { status: action.status }) })
            annoncer('C’est enregistré.')
            await recharger()
          }} />}
        </>
      )}</Pagine>
    </Page>
  )
}

function Clients() {
  const { annoncer } = useSession()
  const [demande, setDemande] = useState(null)
  const [client, setClient] = useState(null)
  const [action, setAction] = useState(null)
  const chercher = async (d) => { setClient(await appeler('POST', '/admin/clients/search', d)); setDemande(d) }
  return (
    <Page titre="Aider un client" sous="Par numéro complet seulement. Chaque recherche est enregistrée avec son motif.">
      <div className="grille">
        <section className="panneau"><Formulaire libelle="Chercher" envoyer={chercher}><Champ nom="phone" libelle="Numéro du client" type="tel" placeholder="6 91 23 45 67" required /><Champ nom="reason" libelle="Motif" placeholder="A perdu son téléphone" required minLength={10} maxLength={200} /></Formulaire></section>
        {client && <section className="panneau pile">
          <div className="ligne entre"><div><h2>{client.name}</h2><p className="petit doux">Inscrit le {jour(client.createdAt)}</p></div><Etiquette genre={client.isActive ? 'ok' : 'non'}>{client.isActive ? 'Actif' : 'Bloqué'}</Etiquette></div>
          <p>{client.cards} carte{client.cards > 1 && 's'}, {client.rewards} cadeau{client.rewards > 1 && 'x'} à utiliser.</p>
          <div><h3>Appareils</h3>{client.devices.map((d) => <div key={d.id} className="rangee"><span className="large">{d.label}<br /><span className="petit doux">{jour(d.createdAt)}</span></span>{d.revokedAt ? <Etiquette>Bloqué</Etiquette> : <button type="button" className="bouton danger mini" onClick={() => setAction({ titre: `Bloquer ${d.label} ?`, effet: 'Toutes les sessions du client sont fermées. Il se reconnecte avec un code, sans perdre ses points.', chemin: `/admin/devices/${d.id}/revoke` })}>Bloquer</button>}</div>)}</div>
          <button type="button" className="bouton danger" onClick={() => setAction({ titre: client.isActive ? 'Bloquer ce compte ?' : 'Débloquer ce compte ?', effet: 'Les points sont gardés dans tous les cas.', chemin: `/admin/clients/${client.id}/status`, corps: { isActive: !client.isActive } })}>{client.isActive ? 'Bloquer le compte' : 'Débloquer le compte'}</button>
        </section>}
      </div>
      {action && <Motif titre={action.titre} effet={action.effet} libelle="Confirmer" fermer={() => setAction(null)} envoyer={async (reason) => { await appeler('POST', action.chemin, { reason, ...action.corps }); annoncer('C’est enregistré.'); await chercher(demande) }} />}
    </Page>
  )
}

function ToutesOperations() {
  const { moi } = useSession()
  return <Page titre="Opérations" sous="Le passé ne se modifie pas : une erreur se corrige par une écriture inverse."><Operations base="/admin" avecCommerce peutCorriger={CONFORMITE.includes(moi.adminRole)} /></Page>
}

function Fraude() {
  const [cible, setCible] = useState(null)
  return (
    <Page titre="Fraude" sous="Une alerte n’est pas une preuve : écoutez le commerçant avant de bloquer.">
      <Pagine chemin="/admin/alerts">{(alertes, recharger) => (
        <>
          {!alertes.length && <p className="panneau doux">Aucune alerte.</p>}
          {alertes.map((a) => <section key={a.id} className="panneau pile-s"><div className="ligne entre plie"><h2>{a.merchant} : {{ SAME_CASHIER: 'un caissier crédite souvent le même client', OWNER_OFFLINE: 'grosse vente sans réseau au nom du propriétaire', DEVICE_CONFLICT: 'une même vente envoyée avec deux montants' }[a.kind]}</h2><Etiquette genre={a.resolvedAt ? 'ok' : 'non'}>{a.resolvedAt ? 'Tranchée' : 'À trancher'}</Etiquette></div>
            {a.kind === 'SAME_CASHIER' ? <><p>Matricule {a.details.matricule} : {a.details.achats} achats en {a.details.jours} jours pour le client n° {a.details.clientNumber}. C’est peut-être un client fidèle. Rien n’a été bloqué.</p><p className="petit doux">{quand(a.createdAt)}</p></>
              : a.kind === 'OWNER_OFFLINE' ? <><p>Vente n° {a.details.sequence} de {fcfa(a.details.montant)}. Demandez au propriétaire s’il l’a bien faite : sans réseau, un employé peut se faire passer pour lui. La vente est comptée.</p><p className="petit doux">{quand(a.createdAt)}, appareil {a.details.device}</p></>
              : <><p>Vente n° {a.details.sequence} : {fcfa(a.details.known)} déjà reçus, puis {fcfa(a.details.received)}. Le second envoi a été refusé.</p><p className="petit doux">{quand(a.createdAt)}, appareil {a.details.device}</p></>}
            {!a.resolvedAt && <div><button type="button" className="bouton second mini" onClick={() => setCible(a)}>Trancher</button></div>}</section>)}
          {cible && <Motif titre="Trancher cette alerte" effet="Notez ce que vous avez vérifié. Pour bloquer l’appareil, passez par « Appareils »." libelle="Classer l’alerte" fermer={() => setCible(null)} envoyer={async (reason) => { await appeler('POST', `/admin/alerts/${cible.id}/resolve`, { reason }); await recharger() }} />}
        </>
      )}</Pagine>
    </Page>
  )
}

function Appareils() {
  const [cible, setCible] = useState(null)
  return (
    <Page titre="Appareils" sous="Chaque caisse signe ses ventes avec sa propre clé. La bloquer coupe cette clé tout de suite.">
      <Pagine chemin="/admin/devices">{(liste, recharger) => (
        <>
          <Tableau colonnes={['Appareil', 'Commerce', 'Dernier envoi hors ligne', 'État', '']} vide="Aucune caisse autorisée." lignes={liste.map((d) => ({ cle: d.id, cellules: [<b key="l">{d.label}</b>, `${d.merchant}${d.store ? `, ${d.store}` : ''}`, quand(d.lastSyncAt), <Etiquette key="e" genre={d.revokedAt ? 'non' : 'ok'}>{d.revokedAt ? 'Bloqué' : 'Autorisé'}</Etiquette>, !d.revokedAt && <button key="b" type="button" className="bouton danger mini" onClick={() => setCible(d)}>Bloquer</button>] }))} />
          {cible && <Motif titre={`Bloquer ${cible.label} ?`} effet="Ses ventes pas encore envoyées seront refusées." libelle="Bloquer" fermer={() => setCible(null)} envoyer={async (reason) => { await appeler('POST', `/admin/devices/${cible.id}/revoke`, { reason }); await recharger() }} />}
        </>
      )}</Pagine>
    </Page>
  )
}

function Cles() {
  const commerces = useLecture('/admin/merchants?status=ACTIVE&limit=200')
  const [creation, setCreation] = useState(false)
  const [version, setVersion] = useState(0)
  return (
    <Page titre="Clés API" sous="Une clé relie le logiciel de caisse d’une structure à Kado. Donnez une clé par magasin." action={<Bouton onClick={() => setCreation(true)}>Donner une clé</Bouton>}>
      <ClesApi key={version} base="/admin/api-keys" avecCommerce />
      {creation && <Lecture de={commerces}>{(liste) => <CleApi base="/admin/api-keys" commerces={liste} fermer={() => { setCreation(false); setVersion(version + 1) }} />}</Lecture>}
    </Page>
  )
}

function Equipe() {
  const equipe = useLecture('/admin/team')
  const { annoncer } = useSession()
  return (
    <Page titre="Équipe et rôles" sous="Chacun a ce qu’il lui faut, et rien de plus.">
      <Lecture de={equipe}>{({ members }) => <Tableau colonnes={['Nom', 'Adresse e-mail', 'Numéro', 'Rôle']} lignes={members.map((m) => ({ cle: m.id, cellules: [<b key="n">{m.name}</b>, m.email ?? 'À ajouter', m.phone, NOMS[m.role]] }))} />}</Lecture>
      <section className="panneau pile" style={{ maxWidth: 520 }}><h2>Donner ou retirer un rôle</h2><p className="doux">La personne doit déjà avoir un compte Kado. Elle entrera ensuite par la page /equipe, avec un code envoyé à son adresse. Vous ne pouvez pas changer votre propre rôle.</p>
        <Formulaire libelle="Enregistrer" envoyer={async ({ email, ...c }) => { await appeler('POST', '/admin/team', email ? { ...c, email } : c); annoncer('Rôle enregistré.'); await equipe.recharger() }}>
          <Champ nom="phone" libelle="Numéro" type="tel" required /><Champ nom="email" libelle="Adresse e-mail" type="email" aide="Obligatoire pour un nouveau membre. Changer l’adresse ferme ses sessions ouvertes." /><Liste nom="role" libelle="Rôle" options={[...Object.entries(NOMS).reverse(), ['', 'Aucun : retirer l’accès']]} /><Champ nom="reason" libelle="Motif" required minLength={10} maxLength={200} />
        </Formulaire>
      </section>
    </Page>
  )
}

const ACTIONS = {
  TICKET_CREDITED: 'Ticket crédité', REWARD_USED: 'Cadeau utilisé', PURCHASE_REVERSED: 'Achat annulé', MERCHANT_STATUS: 'État d’un commerce', PLAN_CHANGED: 'Offre changée', DEVICE_REVOKED: 'Appareil bloqué', CLIENT_SEARCH: 'Recherche d’un client',
  CLIENT_BLOCKED: 'Compte bloqué', CLIENT_UNBLOCKED: 'Compte débloqué', ALERT_RESOLVED: 'Alerte tranchée', ADMIN_ROLE: 'Rôle changé', TEAM_LOGIN: 'Connexion à l’équipe', STAFF_ADDED: 'Employé ajouté', STAFF_UPDATED: 'Employé modifié', API_KEY_CREATED: 'Clé API créée', API_KEY_REVOKED: 'Clé API bloquée', PROGRAM_PUBLISHED: 'Règle publiée', SALES_IMPORTED: 'Ventes importées',
}

function Journal() {
  return (
    <Page titre="Journal" sous="Personne ne peut modifier ou effacer une ligne, pas même un super administrateur.">
      <Pagine chemin="/admin/audit">{(lignes) => <Tableau colonnes={['Quand', 'Action', 'Par', 'Commerce', 'Motif ou détail']} lignes={lignes.map((l) => ({ cle: l.id, cellules: [quand(l.createdAt), <b key="a">{ACTIONS[l.action] ?? l.action}</b>, l.by, l.merchant ?? '', l.details.reason ?? Object.entries(l.details).map(([c, v]) => `${c} : ${v}`).join(', ')] }))} />}</Pagine>
    </Page>
  )
}
