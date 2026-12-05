import { describe, expect, it } from 'vitest'
import { connectedCatalog, regionPlants, worldPlaces } from './regionCatalog'
import { breadcrumb, createPlaces, establishmentId, placeById, placeTrail, validatePlaces } from './places'
import { lotEntry } from './doors'
import { APOTHEKE_ID } from './regions/interiors/apotheke'

const regions = new Map(regionPlants.map(r => [r.id, r]))
const pharmacy = establishmentId('de-altstadt', 'apotheke')
const pharmacyName = regions.get('de-altstadt').lots.find(l => l.id === 'apotheke').sign || 'Apotheke'

describe('lugares persistentes', () => {
  it('registra hierarquia de país, cidade, bairro, estabelecimento e interior, com rótulos locais', () => {
    const { places } = connectedCatalog()
    expect(places).toBe(worldPlaces)
    expect(placeTrail(places, APOTHEKE_ID).map(p => [p.id, p.kind])).toEqual([
      ['de', 'country'], ['de-freiburg', 'city'], ['de-altstadt', 'district'],
      [pharmacy, 'establishment'], [APOTHEKE_ID, 'interior'],
    ])
    expect(breadcrumb(places, pharmacy)).toBe(`Deutschland › Freiburg › Münsterplatz › ${pharmacyName}`)
    expect(breadcrumb(places, APOTHEKE_ID)).toBe(`Deutschland › Freiburg › Münsterplatz › ${pharmacyName} › Verkaufsraum`)
    expect(placeById(places, pharmacy)).toMatchObject({ lang: 'de', labelPt: 'Farmácia', address: 'Münsterplatz, Freiburg · 6' })
    expect(placeById(places, APOTHEKE_ID)).toMatchObject({ lang: 'de', entry: { regionId: APOTHEKE_ID, point: regions.get(APOTHEKE_ID).spawns.home } })
    expect(placeById(places, establishmentId('de-altstadt', 'arquivo'))?.rpgPlaceId).toBe('archiv')
    expect(placeById(places, 'de-altstadt')?.rpgPlaceId).toBe('muensterplatz')
    expect(placeTrail(places, 'fr-saint-claire').map(p => p.id)).toEqual(['fr', 'fr-saint-claire'])
    expect(placeById(places, 'nunca')).toBeUndefined()
    expect(breadcrumb(places, 'nunca')).toBe('')
    expect(validatePlaces(places, regions)).toEqual([])
  })

  it('cobre os lotes por id, não pela ordem ou pelo nome da placa', () => {
    const german = regions.get('de-altstadt')
    for (const lot of german.lots) {
      const place = placeById(worldPlaces, establishmentId(german.id, lot.id))
      expect(place?.entry.point).toEqual(lotEntry(lot))
    }
    const lots = [...german.lots].reverse().map(lot => lot.id === 'apotheke' ? { ...lot, sign: 'Neue Apotheke' } : lot)
    const revised = createPlaces(regionPlants.map(r => r.id === german.id ? { ...r, lots } : r))
    expect(placeById(revised, pharmacy)?.address).toBe(placeById(worldPlaces, pharmacy)?.address)
    expect(placeById(revised, pharmacy)?.name).toBe('Neue Apotheke')
    expect(placeById(revised, APOTHEKE_ID)?.parent).toBe(pharmacy)
  })

  it('prepara os ids do Münster, Gasthaus e Kaufhaus quando esses lotes entram na planta', () => {
    const german = regions.get('de-altstadt')
    const revised = createPlaces(regionPlants.map(r => r.id === german.id ? { ...r, lots: [...r.lots,
      ...['muenster', 'gasthaus', 'kaufhaus'].filter(id => !r.lots.some(l => l.id === id))
        .map(id => ({ ...r.lots[0], sign: undefined, id })),
    ] } : r))
    for (const id of ['muenster', 'gasthaus', 'kaufhaus']) expect(placeById(revised, establishmentId(german.id, id))?.parent).toBe(german.id)
  })

  it('reprova duplicatas, pais ausentes/cíclicos, vínculo inválido e entrada bloqueada', () => {
    const place = placeById(worldPlaces, pharmacy)
    expect(validatePlaces([...worldPlaces, place], regions).join()).toContain('IDs de lugar repetidos')
    for (const parent of ['ausente', pharmacy, 'fr']) {
      expect(validatePlaces(worldPlaces.map(p => p.id === pharmacy ? { ...p, parent } : p), regions).join()).toContain('hierarquia inválida')
    }
    const lot = regions.get('de-altstadt').lots.find(l => l.id === 'apotheke')
    const bad = worldPlaces.map(p => p.id === pharmacy ? {
      ...p, rpgPlaceId: 'nunca', entry: { ...p.entry, point: lot.bounds.center },
    } : p)
    const errors = validatePlaces(bad, regions).join()
    expect(errors).toContain('LUGARES desconhecido')
    expect(errors).toContain('entrada inalcançável')
    expect(validatePlaces(worldPlaces.filter(p => p.id !== APOTHEKE_ID), regions).join()).toContain('região sem lugar')
  })
})
