import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { appeler } from '../../coeur/api'
import { telephoneDe } from '../../coeur/horsligne'
import { Bouton, Champ, Etiquette, Fenetre, Formulaire, Lecture, Liste, Page, useLecture } from '../../interface/communs'
import { jour } from '../../interface/formats'
import { Icone } from '../../interface/icones'
import { Vignette, tons } from '../../interface/papier'
import { invitationInstaller, useSession } from '../../session'

const GROUPES = [
  ['Pour vous reconnaître', [['FIRST_NAME', 'Mon prénom', 'On vous accueille par votre prénom'], ['LAST_NAME', 'Mon nom'], ['PHONE', 'Mon numéro', 'La boutique pourra vous appeler'], ['BIRTHDAY', 'Mon anniversaire', 'Le jour et le mois, jamais l’année'], ['SEX', 'Femme ou homme']]],
  ['Pour vous écrire', [['NOTIFICATIONS', 'Notifications', 'Rappels et cadeaux qui expirent']]], // SMS et WHATSAPP restent cachés tant que Kado n'en envoie pas
]

export function Partage() {
  const { id } = useParams()
  const { annoncer } = useSession()
  const cartes = useLecture('/me/cards')
  const lecture = useLecture(`/me/shops/${id}/sharing`)
  const [partage, setPartage] = useState(null)
  const changer = async (choix) => {
    try {
      setPartage(await appeler('PATCH', `/me/shops/${id}/sharing`, choix))
    } catch (e) { annoncer(e.message) }
  }
  const commerce = cartes.donnees?.find((c) => c.merchant.id === id)?.merchant
  return (
    <div className="pile">
      <div className="ligne"><Link className="rond" to={`/app/cartes/${id}`} aria-label="Retour"><Icone nom="gauche" /></Link><h1>Mon partage</h1></div>
      <Lecture de={lecture}>{(lu) => {
        const { scopes, seenByShop: vu } = partage ?? lu
        return (
          <>
            <section className="panneau pile-s" style={{ ...tons(commerce?.color), background: 'var(--fonce)', color: '#fff' }} aria-live="polite">
              <p>{commerce?.name ?? 'Cette boutique'} vous voit ainsi</p>
              <div className="panneau ligne" style={{ color: 'var(--encre)' }}><span className="pastille" style={{ background: 'var(--vert)' }}>{vu.label[0]}</span><div><b>{vu.label}</b><p className="petit doux">{[vu.phone, vu.birthday && `anniversaire le ${vu.birthday}`, vu.sex && { F: 'femme', M: 'homme' }[vu.sex]].filter(Boolean).join(', ') || (scopes.FIRST_NAME || scopes.LAST_NAME ? 'Rien d’autre sur vous' : 'Rien de personnel')}</p></div></div>
            </section>
            <div className="grille">{GROUPES.map(([titre, choix]) => (
              <section key={titre} className="panneau"><h2>{titre}</h2>{choix.map(([cle, nom, aide]) => (
                <label key={cle} className="bascule"><span className="large"><b>{nom}</b>{aide && <><br /><span className="petit doux">{aide}</span></>}</span><input type="checkbox" role="switch" checked={scopes[cle]} onChange={(e) => changer({ [cle]: e.target.checked })} /></label>
              ))}</section>
            ))}</div>
            <p className="centre" style={{ color: 'var(--vert)', fontWeight: 600 }}>Vos points ne dépendent jamais de ces choix.</p>
            <Bouton genre="danger" onClick={() => changer(Object.fromEntries(Object.keys(scopes).map((c) => [c, false])))}>Ne plus rien partager ici</Bouton>
          </>
        )
      }}</Lecture>
    </div>
  )
}

export function Partages() {
  const lecture = useLecture('/me/cards')
  return (
    <Page titre="Qui sait quoi sur vous" sous="Par défaut, une boutique ne connaît qu’un numéro de client et vos achats chez elle.">
      <Lecture de={lecture}>{(cartes) => cartes.length ? <div className="panneau">{cartes.map(({ merchant: m }) => <Link key={m.id} className="rangee" to={`/app/cartes/${m.id}/partage`}><Vignette commerce={m} taille={44} /><b className="large">{m.name}</b><Icone nom="droite" /></Link>)}</div> : <p className="panneau doux">Aucune boutique pour le moment.</p>}</Lecture>
    </Page>
  )
}

function Installer() {
  const [invitation, setInvitation] = useState(invitationInstaller)
  const [installee] = useState(() => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone)
  useEffect(() => {
    const pret = () => setInvitation(invitationInstaller())
    window.addEventListener('installable', pret)
    return () => window.removeEventListener('installable', pret)
  }, [])
  if (installee) return null
  return (
    <section className="panneau menthe pile-s"><h2>Installer Kado</h2>
      {invitation ? <><p>Kado s’ouvre comme une application et garde vos cartes sans réseau.</p><div><Bouton onClick={async () => { await invitation.prompt(); setInvitation(null) }}>Installer</Bouton></div></>
        : <p>{/iPhone|iPad/.test(navigator.userAgent) ? 'Touchez Partager, puis « Sur l’écran d’accueil ».' : 'Ouvrez le menu de votre navigateur, puis touchez « Installer ».'}</p>}
    </section>
  )
}

export function Profil() {
  const { moi, actualiser, quitter, oublier, annoncer } = useSession()
  const appareils = useLecture('/me/devices')
  const [ici, setIci] = useState(null)
  const [suppression, setSuppression] = useState(false)
  useEffect(() => { telephoneDe(moi.id).then((t) => setIci(t?.id)) }, [moi])
  const exporter = async () => {
    const donnees = await appeler('GET', '/me/export')
    const lien = document.createElement('a')
    lien.href = URL.createObjectURL(new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' }))
    lien.download = 'mes-donnees-kado.json'
    lien.click()
    URL.revokeObjectURL(lien.href)
  }
  return (
    <Page titre={[moi.firstName, moi.lastName].filter(Boolean).join(' ') || 'Mon profil'} sous={moi.phone}>
      <Installer />
      <div className="grille">
        <section className="panneau pile"><h2>Mes informations</h2><p className="petit doux">Elles sont facultatives, et visibles seulement des boutiques que vous choisissez.</p>
          <Formulaire key={moi.id} libelle="Enregistrer" envoyer={async (c) => { await appeler('PATCH', '/me', { ...c, birthDate: c.birthDate || null }); await actualiser(); annoncer('Enregistré.') }}>
            <Champ nom="firstName" libelle="Prénom" defaultValue={moi.firstName} autoComplete="given-name" maxLength={60} />
            <Champ nom="lastName" libelle="Nom" defaultValue={moi.lastName} autoComplete="family-name" maxLength={60} />
            <Champ nom="birthDate" libelle="Date de naissance" type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} defaultValue={moi.birthDate ?? ''} />
            <Liste nom="sex" libelle="Sexe" defaultValue={moi.sex} options={[['', 'Je préfère ne pas dire'], ['F', 'Femme'], ['M', 'Homme']]} />
          </Formulaire>
        </section>
        <div className="pile">
          <section className="panneau">
            <Link className="rangee" to="/app/rappels"><Icone nom="cloche" /><span className="large"><b>Mes rappels</b></span><Icone nom="droite" /></Link>
            <Link className="rangee" to="/app/partages"><Icone nom="cadenas" /><span className="large"><b>Ce que je partage</b></span><Icone nom="droite" /></Link>
            <Link className="rangee" to="/inscrire"><Icone nom="boutique" /><span className="large"><b>J’ai un commerce</b></span><Icone nom="droite" /></Link>
          </section>
          <section className="panneau"><h2>Mes appareils</h2><p className="petit doux">Téléphone perdu ? Bloquez-le. Tous vos appareils devront alors se reconnecter avec un code.</p>
            <Lecture de={appareils}>{(liste) => liste.filter((d) => !d.revokedAt).map((d) => (
              <div key={d.id} className="rangee"><Icone nom="telephone" /><span className="large"><b>{d.label}</b><br /><span className="petit doux">depuis le {jour(d.createdAt)}</span></span>
                {d.id === ici ? <Etiquette genre="ok">Celui-ci</Etiquette> : <Bouton genre="danger mini" onClick={async () => { await appeler('POST', `/me/devices/${d.id}/revoke`); await appareils.recharger() }}>Bloquer</Bouton>}</div>
            ))}</Lecture>
          </section>
          <section className="panneau pile-s"><Bouton genre="second" onClick={exporter}><Icone nom="telecharger" />Récupérer mes données</Bouton><Bouton genre="second" onClick={() => quitter()}>Me déconnecter</Bouton><button type="button" className="bouton danger" onClick={() => setSuppression(true)}>Supprimer mon compte</button></section>
        </div>
      </div>
      {suppression && <Fenetre titre="Supprimer mon compte ?" fermer={() => setSuppression(false)}>
        <p>Vos cartes, vos points et vos cadeaux seront perdus. Votre nom et votre numéro sont effacés tout de suite. Les boutiques gardent leurs ventes, sans savoir qu’elles viennent de vous.</p>
        <Bouton genre="danger" onClick={async () => { await appeler('DELETE', '/me'); await oublier() }}>Supprimer définitivement</Bouton>
      </Fenetre>}
    </Page>
  )
}
