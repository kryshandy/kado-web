// Le site demande-t-il seulement ce que le serveur sait faire ? Voir contrats/README.md.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ETATS, OFFRES, ROLES, SECTEURS } from './interface/formats'
import { PAPIERS } from './interface/papier'

const racine = new URL('../', import.meta.url)
const lire = (chemin) => readFileSync(new URL(chemin, racine), 'utf8').replaceAll('\r\n', '\n')
const api = JSON.parse(lire('contrats/api.json'))
const paquet = JSON.parse(lire('package.json'))
const sources = readdirSync(new URL('src/', racine), { recursive: true }).map((f) => f.replaceAll('\\', '/'))
  .filter((f) => /\.jsx?$/.test(f) && !f.includes('.test.')).map((f) => [f, lire(`src/${f}`)])

/** « /me/rewards/${id}/show?x=1 » devient « /me/rewards/{}/show ». */
const forme = (chemin) => {
  let avant
  do { avant = chemin; chemin = chemin.replace(/\$\{[^{}]*\}/g, '{}') } while (chemin !== avant)
  return chemin.split('?')[0]
}
const routes = Object.entries(api.routes)
// Une partie variable de l'appel peut tenir la place d'un mot fixe : « /${plan ou status} ».
const trouver = (chemin) => routes.filter(([r]) => {
  const [a, b] = [r.split('/'), forme(chemin).split('/')]
  return a.length === b.length && b.every((p, i) => p === a[i] || p === '{}')
})

describe('contrat avec le serveur', () => {
  it('suit la même version que le serveur', () => expect(paquet.version.split('.').slice(0, 2)).toEqual(api.version.split('.').slice(0, 2)))

  it('n’appelle que des routes et des méthodes qui existent', () => {
    const faux = [], calcules = []
    for (const [fichier, texte] of sources) {
      for (const [, fonction, suite] of texte.matchAll(/\b(appeler|envoyer|useLecture|lireAvecCopie)\(([^\n]*)/g)) {
        const litteral = suite.match(fonction === 'appeler' || fonction === 'envoyer' ? /^'([A-Z]+)', (['`])(\/.*?)\2(?=[,)])/ : /^()(['`])(\/.*?)\2(?=[,)])/)
        if (!litteral) { calcules.push(fichier); continue }
        const [, methode, , chemin] = litteral
        if (!trouver(chemin).some(([, methodes]) => methodes.includes(methode || 'GET'))) faux.push(`${fichier} : ${methode || 'GET'} ${chemin}`)
      }
      // Chemins donnés à un composant commun : <ClesApi base="/admin/api-keys" />
      for (const [, , chemin] of texte.matchAll(/\b(base|chemin)(?:=|: |=\{)["'`](\/(?:me|admin|merchant)\/[^"'`]+)["'`]/g)) if (!trouver(chemin).length) faux.push(`${fichier} : ${chemin}`)
    }
    expect(faux).toEqual([])
    // Un nouvel appel dont le chemin est calculé échappe au contrôle : l'ajouter ici est un choix, pas un oubli.
    expect([...new Set(calcules)].sort()).toEqual(['coeur/api.js', 'interface/ClesApi.jsx', 'interface/Operations.jsx', 'interface/communs.jsx', 'pages/Caisse.jsx', 'pages/Developpeurs.jsx', 'pages/admin/Admin.jsx'])
  })

  it('n’utilise que des codes connus du serveur', () => {
    const locaux = ['HORS_RESEAU', 'A_ENVOYER', 'KADO_CLE'] // états propres à l'appareil, et exemple de la documentation
    const connus = new Set([...api.erreurs, ...Object.values(api.listes).flat(), ...locaux, 'ALREADY_DONE'])
    const inconnus = sources.flatMap(([f, t]) => [...t.matchAll(/'([A-Z]+(?:_[A-Z]+)+)'/g)].filter(([, code]) => !connus.has(code)).map(([, code]) => `${f} : ${code}`))
    expect(inconnus).toEqual([])
  })

  it('sait nommer chaque valeur que le serveur peut envoyer', () => {
    const cles = (o) => Object.keys(o).sort()
    const { listes } = api
    expect(cles(ROLES)).toEqual([...listes.employe].sort())
    expect(cles(OFFRES)).toEqual([...listes.offre].sort())
    expect(cles(ETATS)).toEqual([...listes.commerce].sort())
    expect([...SECTEURS].sort()).toEqual([...listes.activite].sort())
    const contient = (fichier, valeurs) => valeurs.filter((v) => !new RegExp(`\\b${v}\\b`).test(lire(`src/${fichier}`)))
    expect(contient('pages/client/Profil.jsx', listes.partage)).toEqual([])
    expect(contient('pages/admin/Admin.jsx', [...listes.administration, ...listes.evenement, ...listes.alerte])).toEqual([])
    expect(contient('pages/client/Rappels.jsx', listes.frequence)).toEqual([])
    expect(contient('pages/commerce/Regles.jsx', [...listes.compteur, ...listes.recompense, ...listes.cycle])).toEqual([])
  })

  it('documente exactement l’API partenaire', () => {
    const decrites = {}
    let courant
    for (const ligne of lire('public/api-partenaire.yaml').split('\npaths:')[1].split(/\n(?=\S)/)[0].split('\n')) {
      const [, chemin] = ligne.match(/^ {2}(\/[^:]*):/) ?? []
      const [, methode] = ligne.match(/^ {4}(get|post|put|patch|delete):/) ?? []
      if (chemin) decrites[courant = chemin.replace(/\{[^}]*\}/g, '{}')] = []
      if (methode) decrites[courant].push(methode.toUpperCase())
    }
    for (const methodes of Object.values(decrites)) methodes.sort()
    expect(decrites).toEqual(api.partenaire)
  })

  it('porte les couleurs de la marque', () => {
    const css = lire('src/styles.css').toLowerCase()
    const { couleurs } = JSON.parse(lire('contrats/marque.json'))
    const tirets = (nom) => nom.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
    for (const [nom, valeur] of Object.entries(couleurs)) if (nom !== 'carte') expect(css).toContain(`--${tirets(nom)}: ${valeur.toLowerCase()};`)
  })

  it('donne à chaque métier le même papier que le mobile', () => expect(PAPIERS).toEqual(JSON.parse(lire('contrats/marque.json')).motifs))

  const voisin = new URL('../backend/contrats/', racine)
  it.skipIf(!existsSync(voisin))('a la même copie que le serveur voisin', () => {
    const contenu = (dossier) => Object.fromEntries(readdirSync(dossier).sort().map((f) => [f, readFileSync(new URL(f, dossier), 'utf8').replaceAll('\r\n', '\n')]))
    expect(contenu(new URL('contrats/', racine)), 'Dans backend : python manage.py contrats').toEqual(contenu(voisin))
  })
})
