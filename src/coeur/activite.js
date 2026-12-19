// Activité du client, gardée seulement s'il a donné son accord. Elle attend le réseau, puis part par lots.
import { appeler, horsReseau } from './api'
import { ecrire, lire } from './base'

const MAX = 300 // de quoi tenir un mois sans réseau
const cle = (compte) => `activite|${compte}`
let suite = Promise.resolve()
const seul = (travail) => (suite = suite.then(travail, travail))

export const noter = (compte, kind, merchantId = null) => seul(async () => {
  const file = (await lire('appareils', cle(compte))) ?? []
  const evenement = { id: crypto.randomUUID(), kind, at: new Date().toISOString(), merchantId }
  await ecrire('appareils', [...file, evenement].slice(-MAX), cle(compte))
})

export const envoyerActivite = (compte) => seul(async () => {
  let file = (await lire('appareils', cle(compte))) ?? []
  while (file.length) {
    try {
      await appeler('POST', '/me/activity', { source: 'SITE', events: file.slice(0, 100) })
    } catch (e) {
      if (horsReseau(e) || ['UNAUTHENTICATED', 'TOO_MANY_REQUESTS', 'INTERNAL'].includes(e.code)) return
    }
    file = file.slice(100) // envoyé, ou refusé pour de bon : le garder bloquerait la suite
    await ecrire('appareils', file, cle(compte))
  }
})
