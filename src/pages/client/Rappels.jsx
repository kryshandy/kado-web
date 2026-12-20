import { useState } from 'react'
import { Link } from 'react-router'
import { appeler } from '../../coeur/api'
import { abonner, desabonner, etatNotifications } from '../../coeur/notifications'
import { maPosition } from '../../coeur/position'
import { Bouton, Choisir, Lecture, useLecture } from '../../interface/communs'
import { jour } from '../../interface/formats'
import { Icone } from '../../interface/icones'
import { useSession } from '../../session'

const FREQUENCES = [['DAILY', 'Chaque jour'], ['WEEKLY', 'Chaque semaine'], ['MONTHLY', 'Chaque mois']]
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' })

const Bascule = ({ nom, aide, actif, changer }) => (
  <label className="bascule"><span className="large"><b>{nom}</b><br /><span className="petit doux">{aide}</span></span><input type="checkbox" role="switch" checked={actif} onChange={(e) => changer(e.target.checked)} /></label>
)

function CetAppareil({ cle }) {
  const { annoncer } = useSession()
  const [etat, setEtat] = useState(etatNotifications)
  const activer = async () => {
    try {
      await abonner(cle)
      annoncer('Cet appareil recevra vos rappels.')
    } finally { setEtat(etatNotifications()) }
  }
  if (!cle) return <p className="petit doux">Les notifications du site ne sont pas encore ouvertes. Celles de l’application mobile fonctionnent sans elles.</p>
  if (etat === 'absent') return <p className="petit doux">Ce navigateur ne reçoit pas de notifications. Sur iPhone, ajoutez d’abord Kado à l’écran d’accueil.</p>
  if (etat === 'denied') return <p className="petit doux">Les notifications sont bloquées. Autorisez-les pour ce site dans les réglages du navigateur.</p>
  return (
    <div className="ligne plie">
      <Bouton genre={etat === 'granted' ? 'second mini' : ''} onClick={activer}><Icone nom="cloche" />Recevoir sur cet appareil</Bouton>
      {etat === 'granted' && <Bouton genre="danger mini" onClick={async () => { await desabonner({ prevenir: true }); annoncer('Plus de rappel sur cet appareil.') }}>Arrêter ici</Bouton>}
    </div>
  )
}

export function Rappels() {
  const { annoncer } = useSession()
  const lecture = useLecture('/me/reminders')
  const cartes = useLecture('/me/cards')
  const [choisi, setChoisi] = useState(null)
  const changer = async (choix) => {
    try {
      setChoisi(await appeler('PATCH', '/me/reminders', choix))
      if ('allShops' in choix) await cartes.recharger()
    } catch (e) { annoncer(e.message) }
  }
  const passage = async (oui) => {
    if (oui) {
      try { await maPosition() } catch (e) { annoncer(e.message); return }
    }
    await changer({ nearby: oui })
  }
  const boutiques = cartes.donnees ?? []
  const permises = boutiques.filter((c) => c.reminders).length
  return (
    <div className="pile">
      <div className="ligne"><Link className="rond" to="/app/profil" aria-label="Retour"><Icone nom="gauche" /></Link><h1>Mes rappels</h1></div>
      <Lecture de={lecture}>{(lu) => {
        const r = choisi ?? lu
        return (
          <>
            {r.enabled && <section className="panneau menthe pile-s" aria-live="polite"><h2>Prochain rappel</h2>
              {r.next ? <p><b>{jour(r.next.at)} à {heure.format(new Date(r.next.at))}</b><br />{r.next.title}. {r.next.body}</p> : <p>Rien d’utile à vous dire pour le moment : vous ne serez pas dérangé.</p>}</section>}
            {(r.enabled || r.nearby) && cartes.donnees && permises === 0 && <section className="panneau sable pile-s"><p>{boutiques.length ? 'Aucune boutique n’a votre accord pour les notifications.' : 'Les rappels commenceront avec votre première carte.'}</p>
              {boutiques.length > 0 && <div><Bouton onClick={() => changer({ allShops: true })}>{boutiques.length > 1 ? `Autoriser mes ${boutiques.length} boutiques` : 'Autoriser ma boutique'}</Bouton></div>}</section>}
            <div className="grille">
              <section className="panneau"><h2>Quand</h2>
                <Bascule nom="Recevoir des rappels" aide="Un seul message, sur ce qui vous est le plus utile" actif={r.enabled} changer={(v) => changer({ enabled: v })} />
                {r.enabled && <div className="pile-s" style={{ marginTop: 12 }}>
                  <label className="champ">Fréquence<Choisir value={r.frequency} onChange={(e) => changer({ frequency: e.target.value })}>{FREQUENCES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Choisir></label>
                  {r.frequency !== 'DAILY' && <label className="champ">{r.frequency === 'MONTHLY' ? 'Le premier' : 'Le'}<Choisir value={r.weekday} onChange={(e) => changer({ weekday: Number(e.target.value) })}>{JOURS.map((j, i) => <option key={j} value={i + 1}>{j}</option>)}</Choisir></label>}
                  <label className="champ">Heure<input key={r.time} type="time" min="08:00" max="20:00" defaultValue={r.time} onBlur={(e) => e.target.value && e.target.value !== r.time && changer({ time: e.target.value })} /><small>Entre 8 h et 20 h. La nuit, Kado se tait.</small></label>
                  <Bascule nom="Cadeaux qui expirent" aide="7 jours avant, puis la veille" actif={r.gifts} changer={(v) => changer({ gifts: v })} />
                </div>}
              </section>
              <div className="pile">
                <section className="panneau pile-s"><h2>Sur cet appareil</h2><CetAppareil cle={r.pushKey} /></section>
                <section className="panneau"><h2>Quand je passe à côté</h2>
                  <Bascule nom="Me prévenir près d’une boutique" aide="Votre position reste sur votre téléphone. Kado ne la reçoit jamais." actif={r.nearby} changer={passage} />
                  <p className="petit doux">Sur ce site, l’alerte apparaît quand vous ouvrez Kado. Avec l’application mobile, elle arrive même application fermée.</p></section>
                {boutiques.length > 0 && <section className="panneau pile-s"><h2>Boutiques autorisées</h2><p className="petit doux">{permises} sur {boutiques.length}</p>
                  <div className="ligne plie">{permises < boutiques.length && <Bouton genre="second mini" onClick={() => changer({ allShops: true })}>Toutes</Bouton>}{permises > 0 && <Bouton genre="second mini" onClick={() => changer({ allShops: false })}>Aucune</Bouton>}<Link className="bouton second mini" to="/app/partages">Choisir une par une</Link></div></section>}
                <section className="panneau"><h2>Améliorer Kado</h2>
                  <Bascule nom="Garder mon activité" aide="Ouvertures et rappels touchés, pendant 180 jours. Jamais votre position. Désactiver efface tout." actif={r.activity} changer={(v) => changer({ activity: v })} /></section>
              </div>
            </div>
          </>
        )
      }}</Lecture>
    </div>
  )
}
