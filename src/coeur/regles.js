// Même calcul que le serveur (backend/loyalty/rules.py), pour un aperçu immédiat.
// Les deux sont vérifiés avec contrats/regles.json. Le serveur reste seul à décider.
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
const pluriel = (n, mot) => `${nombre(n)} ${mot}${n > 1 && !mot.endsWith('s') ? 's' : ''}`

export function gagner({ counter, limits }, montant) {
  if (counter.type === 'STAMPS') return 1
  if (counter.type === 'CUMULATIVE_AMOUNT') return montant
  const points = Math.floor(montant / counter.per.amount) * counter.per.points
  return Math.min(points, limits.maxPointsPerTransaction || points)
}

export function avancer({ tiers, cycle }, avant, gain) {
  const dernier = tiers.at(-1).threshold
  let apres = avant + gain
  const debloques = []
  for (let cycle_ = 0; cycle_ < 20; cycle_++) { // même plafond que le serveur : un achat ne donne pas des centaines de cadeaux
    for (const t of tiers) if (avant < t.threshold && t.threshold <= apres) debloques.push(t.reward.label)
    if (apres < dernier) return [apres, debloques]
    if (cycle === 'RESET') return [0, debloques]
    avant = 0
    apres -= dernier
  }
  return [apres % dernier, debloques]
}

/** Part maximale des achats rendue aux clients, quand elle se calcule sans hypothèse. */
export function coutMax({ counter, tiers: [t, autre] }) {
  if (counter.type !== 'STAMPS' || autre || t.reward.type !== 'PERCENT_DISCOUNT') return null
  return Math.round((t.reward.value / (t.threshold + 1)) * 10) / 10
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const don = ({ type, label, maxDiscountAmount: plafond }) => label + (plafond && type === 'PERCENT_DISCOUNT' ? `, sans dépasser ${nombre(plafond)} FCFA` : '')
const quand = ({ daysOfWeek: j = [1, 2, 3, 4, 5, 6, 7], timeWindows: h = [] }) => (j.length < 7 ? ` Jours : ${j.map((d) => JOURS[d - 1]).join(', ')}.` : '') + (h.length ? ` Heures : ${h.map((f) => `${f.start} à ${f.end}`).join(', ')}.` : '')

export function phrase({ counter, conditions, tiers }) {
  const { minAmount } = conditions
  const fin = quand(conditions)
  const plancher = minAmount ? ` Achat minimum : ${nombre(minAmount)} FCFA.` : ''
  const minimum = minAmount ? ` d’au moins ${nombre(minAmount)} FCFA` : ''
  const cadeaux = (unite) => tiers.map((t) => `${pluriel(t.threshold, unite)} = ${don(t.reward)}`).join(' ; ')
  if (counter.type === 'POINTS') return `${pluriel(counter.per.points, 'point')} par ${nombre(counter.per.amount)} FCFA dépensés. ${cadeaux('point')}.${plancher}${fin}`
  if (counter.type === 'CUMULATIVE_AMOUNT') return `${tiers.map((t) => `Pour ${nombre(t.threshold)} FCFA dépensés : ${don(t.reward)}`).join(' ; ')}.${plancher}${fin}`
  if (tiers.length > 1) return `À chaque ${counter.unit}${minimum}, 1 tampon. ${cadeaux('tampon')}.${fin}`
  return `Après ${pluriel(tiers[0].threshold, counter.unit)}${minimum} : ${don(tiers[0].reward)}.${fin}`
}

export function simuler(regle, achats) {
  let valeur = 0
  return achats.map((montant) => {
    if (montant < regle.conditions.minAmount) return { montant, gain: 0, apres: valeur, cadeaux: [] }
    const gain = gagner(regle, montant)
    const [apres, cadeaux] = avancer(regle, valeur, gain)
    valeur = apres
    return { montant, gain, apres, cadeaux }
  })
}
