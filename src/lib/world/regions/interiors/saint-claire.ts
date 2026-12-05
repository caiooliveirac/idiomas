// Saint-Claire: três salas da história, entradas e mobiliário na mesma planta D-106.
import type { RegionLot, RegionResident } from '../../region'
import { ARCHIVES, BIBLIOTHEQUE, BOULANGERIE, frenchResident } from '../../story/sites'
import { RE_ITEM } from '../../../rpg/packs/relogio-esquecido'
import { item, storyProp, storyRoom } from './story'

// Conserva as estações de estudo do próprio caderno, agora dentro do lugar.
const studyDesk = (id: string, sign: string, x: number, z: number) => ({
  ...storyProp('etude-' + id, 'notice', x, z, x, z + 1.05, sign, 1.25), station: id,
})
const resident = (id: 'nadia' | 'ines' | 'lucie', x: number, z: number): RegionResident => frenchResident(id, x, z)

export function archives(lot: RegionLot) {
  return storyRoom(lot, ARCHIVES, 'Salle de consultation', 'Arquivo de fotografias e documentos de Saint-Claire, fictício.', [
    item('classeurs', 'cabinet', 0, -3.4, 7.4, .7, 1.65),
    item('bureau', 'table', -.5, -1.15, 3.55, 1.15, .95),
    item('tables-consultation', 'table', 2.75, .6, 1.4, 1.1, .85),
  ], [
    storyProp('registre-archives', 'album', -.85, -1.15, -.85, -.1, 'Registres', .95),
    storyProp('tirages', 'photo', 2.75, .6, 2.75, 1.65, 'Photographies', .85),
    studyDesk('arquivo', 'Archives · Lecture', -3.40, -2.8),
  ], [resident('nadia', 1.9, -1.75)], '#47685d', 'fr')
}

export function bibliotheque(lot: RegionLot) {
  return storyRoom(lot, BIBLIOTHEQUE, 'Salle de lecture', 'Biblioteca do bairro, com álbuns de cópias do arquivo.', [
    item('rayonnage', 'shelves', 0, -3.4, 7.5, .65, 2.15),
    { ...item('rayonnage-ouest', 'shelves', -3.8, 0, 4.0, .65, 1.95),
      bounds: { center: { x: -3.8, z: 0 }, width: 4, depth: .65, yaw: Math.PI / 2 } },
    item('table-album', 'table', 1.7, -.9, 3, 1.3, .86),
    item('chaise', 'chair', -.1, -.9, .8, .8, .95),
  ], [
    storyProp('album-fotos', 'album', .95, -.9, .95, .35, 'Les photos du quartier', .86),
    storyProp('photo-quai-verso', 'photo', 2.6, -.8, 2.6, .35, 'Photo · Un quai, 1987', .87),
    studyDesk('biblioteca', 'Bibliothèque · Lire', -.9, -2.7),
  ], [resident('ines', 2.3, -2.3)], '#637785', 'fr')
}

export function boulangerie(lot: RegionLot) {
  return storyRoom(lot, BOULANGERIE, 'La boulangerie de Lucie', 'Padaria de bairro: pão rústico, carta e duas xícaras.', [
    item('etagere-pains', 'shelves', 0, -3.4, 7.4, .65, 1.92),
    item('comptoir', 'counter', -.75, -1.5, 4.4, .95, 1.02),
    item('petrin', 'cabinet', 3.3, -2.8, 1.5, 1.1, .9),
    item('table-fenetre', 'table', 2.7, .7, 1.7, 1.2, .82),
    item('chaise', 'chair', 2.7, 1.85, .8, .8, .95),
  ], [
    storyProp('pains', 'breads', -1.5, -1.5, -1.5, -.45, 'Pain de campagne', 1.02),
    storyProp('enveloppe-messager', 'paper', .92, -1.5, .92, -.45, 'Lettre pour le messager', 1.02),
    storyProp('caixa-recados', 'letterbox', -2.5, -1.5, -2.5, -.45, 'Messages', 1.02),
    storyProp(RE_ITEM.carta, 'paper', 2.9, .8, 1.4, .8, 'Für die Familie Sommer', .83),
    storyProp('mesa-choix', 'cups', 2.25, .65, 1.3, .1, 'Deux tasses · Le choix', .82),
    storyProp('relogio-perto-petrin', 'clock', 3.3, -2.8, 3.3, -1.75, 'La montre d’Élise', .9),
  ], [resident('lucie', 2.1, -1.7)], '#9b6748', 'fr')
}
