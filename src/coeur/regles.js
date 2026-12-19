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
  for (;;) {
    for (const t of tiers) if (avant < t.threshold && t.threshold <= apres) debloques.push(t.reward.label)
    if (apres < dernier) return [apres, debloques]
    if (cycle === 'RESET') return [0, debloques]
    avant = 0
    apres -= dernier
  }
}

/** Part maximale des achats rendue aux clients, quand elle se calcule sans hypothèse. */
export function coutMax({ counter, tiers: [t, autre] }) {
  if (counter.type !== 'STAMPS' || autre || t.reward.type !== 'PERCENT_DISCOUNT') return null
  return Math.round((t.reward.value / (t.threshold + 1)) * 10) / 10
}

export function phrase({ counter, conditions: { minAmount }, tiers }) {
  const minimum = minAmount ? ` d’au moins ${nombre(minAmount)} FCFA` : ''
  const cadeaux = (unite) => tiers.map((t) => `${pluriel(t.threshold, unite)} = ${t.reward.label}`).join(' ; ')
  if (counter.type === 'POINTS') return `${pluriel(counter.per.points, 'point')} par ${nombre(counter.per.amount)} FCFA dépensés. ${cadeaux('point')}.`
  if (counter.type === 'CUMULATIVE_AMOUNT') return `${tiers.map((t) => `Pour ${nombre(t.threshold)} FCFA dépensés : ${t.reward.label}`).join(' ; ')}.`
  if (tiers.length > 1) return `À chaque ${counter.unit}${minimum}, 1 tampon. ${cadeaux('tampon')}.`
  return `Après ${pluriel(tiers[0].threshold, counter.unit)}${minimum} : ${tiers[0].reward.label}.`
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
