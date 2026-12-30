import { afterEach, expect, it, vi } from 'vitest'
import { appeler } from './api'

const repondre = (corps, status = 200) => vi.stubGlobal('fetch', async () => new Response(corps, { status }))
afterEach(() => vi.unstubAllGlobals())

it('une page HTML reçue à la place de l’API vaut une absence de réseau, jamais une réponse vide', async () => {
  repondre('<!doctype html><title>Kado</title>')
  await expect(appeler('GET', '/me')).rejects.toMatchObject({ code: 'HORS_RESEAU' })
})

it('une lecture part en POST, que le cache du site ne garde jamais ; une écriture garde sa méthode', async () => {
  const envois = []
  vi.stubGlobal('fetch', async (_, { method, headers }) => { envois.push([method, headers['X-HTTP-Method-Override']]); return new Response('{}') })
  for (const methode of ['GET', 'POST', 'PATCH', 'DELETE']) await appeler(methode, '/me')
  expect(envois).toEqual([['POST', 'GET'], ['POST', undefined], ['PATCH', undefined], ['DELETE', undefined]])
})

it('rend les vraies réponses de l’API, même vides', async () => {
  repondre('[]')
  expect(await appeler('GET', '/shops')).toEqual([])
  repondre(null, 204)
  expect(await appeler('POST', '/auth/logout')).toBeNull()
})
