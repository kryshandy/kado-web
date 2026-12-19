import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lireTableau, versDate, versVentes } from './fichier'
import { coutMax, phrase, simuler } from './regles'
import { cleDeChiffrement, creerCles, lireQr, octets, sceller } from './signature'

const contrat = (nom) => JSON.parse(readFileSync(new URL(`../../contrats/${nom}.json`, import.meta.url)))

describe('règles : mêmes résultats que le serveur', () => {
  it.each(contrat('regles'))('$nom', ({ definition, achats, texte, gagne, apres, recompenses, coutMax: cout }) => {
    const etapes = simuler(definition, achats)
    expect(phrase(definition)).toBe(texte)
    expect(etapes.map((e) => e.gain)).toEqual(gagne)
    expect(etapes.map((e) => e.apres)).toEqual(apres)
    expect(etapes.map((e) => e.cadeaux)).toEqual(recompenses)
    expect(coutMax(definition)).toBe(cout)
  })
})

describe('tickets hors ligne', () => {
  const { jeton, clePublique, cleChiffrement, contenu, appareil } = contrat('ticket-hors-ligne')
  const texte = new TextEncoder()

  /** Ce que fait le serveur : signature d'abord, contenu ensuite. */
  async function ouvrir(recu, publique) {
    const corps = recu.slice(0, recu.lastIndexOf('.'))
    const cle = await crypto.subtle.importKey('raw', octets(publique), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    if (!await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, cle, octets(recu.split('.')[2]), texte.encode(`KADO|${corps}`))) return 'REFUSE'
    const boite = octets(corps.split('.')[1]).slice(9)
    const aes = await crypto.subtle.importKey('raw', octets(cleChiffrement), 'AES-GCM', false, ['decrypt'])
    const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: boite.slice(0, 12), additionalData: texte.encode(`KADO2|${corps[0]}`) }, aes, boite.slice(12))
    return JSON.parse(new TextDecoder().decode(clair))
  }

  it('relit le ticket d’exemple partagé', async () => expect(await ouvrir(jeton, clePublique)).toEqual(contenu))
  it('scelle un ticket que seul le serveur relit, et refuse un ticket modifié', async () => {
    const { prive, publique } = await creerCles()
    expect(publique).toHaveLength(87)
    const appareilTest = { id: appareil, prive, chiffre: await cleDeChiffrement(cleChiffrement) }
    const [bon, autre] = [await sceller('O', { n: 1, a: 500, t: 1 }, appareilTest), await sceller('O', { n: 1, a: 900000, t: 1 }, appareilTest)]
    expect(await ouvrir(bon, publique)).toEqual({ n: 1, a: 500, t: 1 })
    expect(bon).toHaveLength(autre.length)
    expect(await ouvrir([...autre.split('.').slice(0, 2), bon.split('.')[2]].join('.'), publique)).toBe('REFUSE')
  })
  it('ne laisse jamais sortir les clés', async () => {
    await expect(crypto.subtle.exportKey('pkcs8', (await creerCles()).prive)).rejects.toThrow()
    await expect(crypto.subtle.exportKey('raw', await cleDeChiffrement(cleChiffrement))).rejects.toThrow()
  })
  it('lit une adresse ou un jeton seul, et ignore les autres QR', () => {
    expect(lireQr(`https://kado.cm/q#${jeton}`)).toEqual({ type: 'O', jeton })
    expect(lireQr('T2.abc-_')).toEqual({ type: 'T', jeton: 'T2.abc-_' })
    for (const autre of ['https://exemple.com', 'T2.', 'O2.sans-signature', 'X2.abc']) expect(lireQr(autre)).toBeNull()
  })
})

describe('fichiers de vente', () => {
  it('lit un export avec guillemets, montants français et retours', () => {
    const { entetes, lignes } = lireTableau('\uFEFFTicket;Total;Date\r\n"C3/871";"16 300,00";19/12/2026 14:02\r\nC3/872;-500;19/12/2026 14:05\r\n;;\r\n')
    expect(entetes).toEqual(['Ticket', 'Total', 'Date'])
    expect(versVentes(lignes, { reference: 0, amount: 1, occurredAt: 2 })).toEqual([{ reference: 'C3-871', amount: 16300, occurredAt: '2026-12-19T14:02:00+01:00' }])
  })
  it('comprend plusieurs écritures de date et de montant', () => {
    expect(versDate('2026-12-19 08:30:10')).toBe('2026-12-19T08:30:00+01:00')
    expect(versDate('demain')).toBeUndefined()
    expect(versVentes([['1', '1.250.000'], ['2', '4500.50'], ['3', '3 000 FCFA']], { reference: 0, amount: 1, occurredAt: '' }).map((v) => v.amount)).toEqual([1250000, 4500, 3000])
  })
})
