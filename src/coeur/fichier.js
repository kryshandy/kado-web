// Lecture d'un export CSV. Chaque logiciel a son séparateur, ses guillemets et ses dates.

export function lireTableau(texte) {
  const propre = texte.replace(/^\uFEFF/, '')
  const premiere = propre.split(/\r?\n/, 1)[0]
  const separateur = [';', '\t', ',', '|'].reduce((a, b) => (premiere.split(b).length > premiere.split(a).length ? b : a))
  const lignes = []
  let ligne = [], case_ = '', cite = false
  for (let i = 0; i < propre.length; i++) {
    const c = propre[i]
    if (cite) {
      if (c !== '"') case_ += c
      else if (propre[i + 1] === '"') { case_ += '"'; i++ } else cite = false
    } else if (c === '"') cite = true
    else if (c === separateur) { ligne.push(case_.trim()); case_ = '' }
    else if (c === '\n') { ligne.push(case_.trim()); lignes.push(ligne); ligne = []; case_ = '' }
    else if (c !== '\r') case_ += c
  }
  if (case_ || ligne.length) lignes.push([...ligne, case_.trim()])
  const pleines = lignes.filter((l) => l.some(Boolean))
  return { entetes: pleines[0] ?? [], lignes: pleines.slice(1) }
}

/** « 19/12/2026 14:02 » ou « 2026-12-19 14:02:10 » devient une date ISO, à l'heure du Cameroun. */
export function versDate(texte) {
  const m = /^(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})(?:[ T]+(\d{1,2})[:h](\d{2}))?/.exec(texte ?? '')
  if (!m) return undefined
  const [a, mois, b] = [m[1], m[2], m[3]]
  const [annee, jour] = a.length === 4 ? [a, b] : [b.length === 2 ? `20${b}` : b, a]
  const d = (x) => x.padStart(2, '0')
  return `${annee}-${d(mois)}-${d(jour)}T${d(m[4] ?? '12')}:${m[5] ?? '00'}:00+01:00`
}

export function versVentes(lignes, { reference, amount, occurredAt }) {
  return lignes.flatMap((l) => {
    // « 16 300,00 FCFA » devient 16300. Un total négatif est un retour : il ne se crédite pas.
    const montant = Number((l[amount] ?? '').replace(/[^\d.,-]/g, '').replace(/[.,]\d{1,2}$/, '').replace(/[.,]/g, ''))
    const numero = (l[reference] ?? '').toUpperCase().replace(/[^A-Z0-9._-]+/g, '-')
    const date = occurredAt === '' ? undefined : versDate(l[occurredAt])
    return numero && montant > 0 ? [{ reference: numero, amount: montant, ...(date && { occurredAt: date }) }] : []
  })
}
