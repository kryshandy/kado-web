import { openDB } from 'idb'

// Tout ce que l'appareil garde pour fonctionner sans réseau.
const base = () => openDB('kado', 1, {
  upgrade(db) {
    db.createObjectStore('cache') // dernières données lues, par compte
    db.createObjectStore('appareils') // clés de signature et dernier numéro de vente
    db.createObjectStore('ventes', { keyPath: ['caisse', 'n'] }) // ventes de la caisse à envoyer
    db.createObjectStore('tickets', { keyPath: 'jeton' }) // tickets scannés par le client à envoyer
  },
})
let ouverte
export const bd = () => (ouverte ??= base())

export const lire = async (magasin, cle) => (await bd()).get(magasin, cle)
export const ecrire = async (magasin, valeur, cle) => (await bd()).put(magasin, valeur, cle)
export const retirer = async (magasin, cle) => (await bd()).delete(magasin, cle)
export const tout = async (magasin) => (await bd()).getAll(magasin)
