export const fcfa = (n) => `${Number(n).toLocaleString('fr-FR').replace(/\s/g, ' ')} FCFA`
export const nombre = (n) => Number(n).toLocaleString('fr-FR').replace(/\s/g, ' ')
const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
const moment = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const jour = (d) => date.format(new Date(d))
export const quand = (d) => (d ? moment.format(new Date(d)) : 'jamais')
/** « chez Jus Baobab », mais jamais « chez Chez Mama Ngono ». */
export const chez = (nom) => `chez ${nom.replace(/^chez /i, '')}`
export const unites = (n, unite) => (unite === 'CUMULATIVE_AMOUNT' ? fcfa(n) : `${nombre(n)} ${unite === 'STAMPS' ? 'tampon' : 'point'}${Math.abs(n) > 1 ? 's' : ''}`)

export const ROLES = { OWNER: 'Propriétaire', MANAGER: 'Gérant', SUPERVISOR: 'Chef de caisse', CASHIER: 'Caisse' }
export const SECTEURS = ['supermarché', 'coiffure', 'restaurant', 'pharmacie', 'boissons', 'boutique', 'autre']
export const OFFRES = { FREE: 'Gratuit', PRO: 'Pro', BUSINESS: 'Business' }
export const ETATS = { PENDING: ['En attente', 'attention'], ACTIVE: ['Actif', 'ok'], SUSPENDED: ['Suspendu', 'non'], REJECTED: ['Refusé', 'non'], CLOSED: ['Fermé', ''] }
export const phrase = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '')
/** « 12 500 » et « 30 % » ne se coupent pas entre deux lignes. */
export const souder = (t) => t.replace(/(\d) (?=\d{3}|FCFA|%)/g, '$1\u00a0')
