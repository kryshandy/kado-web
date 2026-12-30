// Le plan des boutiques, dessiné par l'appareil. Vraies positions, aucune rue inventée : il situe, « Y aller » guide.
// Aucun service extérieur n'apprend où se trouve le client.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { distance, ecrireDistance } from '../coeur/position'
import { Icone } from './icones'
import { Vignette } from './papier'

const KM = 110.9 // un degré de latitude, en kilomètres
const H = 300
const est = (la) => KM * Math.cos(la * Math.PI / 180)
const borner = (e) => Math.min(1200, Math.max(8, e))

/** Le client au milieu et ses boutiques les plus proches autour. Sans position, toutes les boutiques. */
function cadrer(magasins, ici, l) {
  if (ici) {
    const metres = magasins.map((m) => distance(ici, [m.latitude, m.longitude])).sort((a, b) => a - b)
    return { la: ici[0], lo: ici[1], e: borner((Math.min(l, H) / 2 - 34) / Math.max(0.05, metres[Math.min(4, metres.length - 1)] / 1000)) }
  }
  const las = magasins.map((m) => m.latitude), los = magasins.map((m) => m.longitude)
  const [bas, haut, ouest, droite] = [Math.min(...las), Math.max(...las), Math.min(...los), Math.max(...los)]
  const la = (bas + haut) / 2
  const e = borner(Math.min((l - 90) / Math.max((droite - ouest) * est(la), 0.2), (H - 142) / Math.max((haut - bas) * KM, 0.2)))
  return { la: la - 21 / e / KM, lo: (ouest + droite) / 2, e }
}
const placer = (v, m, l) => [l / 2 + (m.longitude - v.lo) * est(v.la) * v.e, H / 2 - (m.latitude - v.la) * KM * v.e]

export function Plan({ boutiques, ici, miennes, localiser }) {
  const cadre = useRef(null), glisse = useRef(null)
  const [l, setL] = useState(360)
  const [vue, setVue] = useState(null) // null : cadrage automatique
  const [choisie, setChoisie] = useState(null)
  const magasins = boutiques.flatMap((b) => b.stores.filter((s) => s.latitude != null).map((s) => ({ ...s, b })))
  // Chaque appui sur « Autour de moi » donne un nouveau tableau : on recadre même si le client n'a pas bougé.
  useEffect(() => { setVue(null); setChoisie(null) }, [ici])
  const vide = !magasins.length
  useEffect(() => {
    if (vide || !window.ResizeObserver) return
    const suivi = new ResizeObserver(([x]) => setL(x.contentRect.width))
    suivi.observe(cadre.current)
    return () => suivi.disconnect()
  }, [vide])
  if (vide) return null

  const v = vue ?? cadrer(magasins, ici, l)
  const groupes = []
  for (const m of magasins) {
    const [x, y] = placer(v, m, l)
    if (x < -24 || y < -24 || x > l + 24 || y > H + 24) continue
    const proche = groupes.find((g) => Math.hypot(g.x - x, g.y - y) < 40)
    if (proche) proche.qui.push(m); else groupes.push({ x, y, qui: [m] })
  }
  const moi = ici && placer(v, { latitude: ici[0], longitude: ici[1] }, l)
  const anneaux = ici ? [250, 500, 1000, 2000, 5000, 10000].map((m) => [m, (v.e * m) / 1000]).filter(([, r]) => r > 34 && r < Math.max(l, H) * 0.75) : []
  const zoomer = (k, centre = v) => setVue({ la: centre.la, lo: centre.lo, e: borner(v.e * k) })
  const toucher = (g) => {
    if (g.qui.length === 1) return setChoisie(g.qui[0])
    const milieu = { la: g.qui.reduce((s, m) => s + m.latitude, 0) / g.qui.length, lo: g.qui.reduce((s, m) => s + m.longitude, 0) / g.qui.length }
    if (v.e < 1100) zoomer(2.4, milieu); else setChoisie(g.qui[(g.qui.findIndex((m) => m.id === choisie?.id) + 1) % g.qui.length]) // au même endroit : une par toucher
  }
  const prendre = (e) => { if (!e.target.closest('a, button')) glisse.current = { x: e.clientX, y: e.clientY, v } }
  const tirer = (e) => {
    const g = glisse.current
    if (!g || Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) return
    setVue({ ...g.v, la: g.v.la + (e.clientY - g.y) / g.v.e / KM, lo: g.v.lo - (e.clientX - g.x) / g.v.e / est(g.v.la) })
  }
  const lacher = () => { glisse.current = null }
  return (
    <section ref={cadre} className="plan" style={{ height: H, touchAction: vue ? 'none' : 'pan-y' }} aria-label={`Plan de ${magasins.length} magasin${magasins.length > 1 ? 's' : ''}. La liste est dessous.`}
      onPointerDown={prendre} onClick={(e) => { if (!e.target.closest('a, button') && !vue) setChoisie(null) }} onPointerMove={tirer} onPointerUp={lacher} onPointerLeave={lacher} onPointerCancel={lacher}>
      {moi && <svg key={`${ici}`} width={l} height={H} aria-hidden="true"><g transform={`translate(${moi[0]} ${moi[1]})`}><g className="onde">{anneaux.map(([m, r]) => <circle key={m} r={r} />)}</g>{anneaux.map(([m, r]) => <text key={m} x={r * 0.707} y={-r * 0.707 + 4}>{m < 1000 ? `${m} m` : `${m / 1000} km`}</text>)}<circle className="moi" r="8" /></g></svg>}
      {groupes.map((g) => {
        const [m] = g.qui, seul = g.qui.length === 1, active = g.qui.some((x) => x.id === choisie?.id)
        return <button type="button" key={m.id} className={`punaise ${active ? 'active' : ''}`} style={{ left: g.x, top: g.y }} onClick={() => toucher(g)} aria-label={seul ? `${m.b.name}, ${m.address ?? ''}` : `${g.qui.length} boutiques proches`}>
          {seul ? <Vignette commerce={m.b} taille={40} ronde /> : <b>{g.qui.length}</b>}{seul && miennes.has(m.b.id) && <i><Icone nom="coche" taille={14} /></i>}{seul && <span aria-hidden="true">{m.address}</span>}
        </button>
      })}
      <div className="plan-boutons">
        <button type="button" aria-label="Zoomer" onClick={() => zoomer(1.7)}>+</button><button type="button" aria-label="Dézoomer" onClick={() => zoomer(1 / 1.7)}>−</button>
        {vue && <button type="button" aria-label="Tout voir" onClick={() => setVue(null)}><Icone nom="synchro" taille={18} /></button>}
      </div>
      {choisie ? <Link className="plan-fiche" to={`/app/decouvrir/${choisie.b.id}`}><Vignette commerce={choisie.b} taille={52} /><span className="large"><b>{choisie.b.name}</b><br /><span className="petit doux">{ici ? `À ${ecrireDistance(distance(ici, [choisie.latitude, choisie.longitude]))}` : choisie.address}</span></span><Icone nom="droite" /></Link>
        : localiser && <div className="plan-moi">{localiser}</div>}
    </section>
  )
}
