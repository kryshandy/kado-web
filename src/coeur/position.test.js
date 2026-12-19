import { expect, it } from 'vitest'
import passages from '../../contrats/passages.json'
import { distance, ecrireDistance, lirePosition, messagePassage, plusProche } from './position'

const ESSOS = [3.871, 11.541]

it('mesure une distance connue', () => {
  expect(distance(ESSOS, ESSOS)).toBe(0)
  expect(Math.round(distance([3.848, 11.502], [4.051, 9.768]) / 1000)).toBe(194) // Yaoundé, Douala
})
it('écrit une distance sans fausse précision', () => {
  expect([12, 430, 960, 2340, 12400].map(ecrireDistance)).toEqual(['50 m', '450 m', '1,0 km', '2,3 km', '12 km'])
})
it('lit une position collée', () => {
  for (const t of ['3.871, 11.541', ' 3.871 11.541 ', 'https://www.google.com/maps/@3.871,11.541,17z', 'https://www.google.com/maps/place/X/@3.9,11.6,17z/data=!3d3.871!4d11.541', 'https://maps.google.com/?q=3.871,11.541']) expect(lirePosition(t), t).toEqual(ESSOS)
  for (const t of ['Essos', 'https://maps.app.goo.gl/abc', '3,871']) expect(lirePosition(t), t).toBeNull()
})
it('ignore les magasins sans position', () => {
  expect(plusProche([{ latitude: null }], ESSOS)).toBeUndefined()
  expect(plusProche([{ id: 'loin', latitude: 4, longitude: 11 }, { id: 'ici', latitude: 3.8711, longitude: 11.541 }], ESSOS).id).toBe('ici')
})
it.each(passages.map((p) => [p.nom, p]))('%s', (_, { carte, attendu }) => expect(messagePassage(carte)).toEqual(attendu))
