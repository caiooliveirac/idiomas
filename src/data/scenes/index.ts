// Cinco cenas embutidas (Protótipo C do GP): neutras de idioma, desenhadas pelo Claude em primitivas.
// Cada relação declarada é conferida contra a geometria nos testes (scene.test.ts).
import type { Scene } from '../../lib/visual/types'

const prov = { by: 'claude-autor' as const, date: '2026-12-03', note: 'W07, desenhado à mão em primitivas' }

const kitchen: Scene = {
  id: 'cozinha', v: 1, pt: 'Cozinha', env: 'casa', w: 800, h: 500, prov,
  bg: [['r', 0, 0, 800, 340, 'wall'], ['r', 0, 340, 800, 160, 'floor'], ['l', 0, 340, 800, 340, 'wood', 3]],
  objects: [
    { k: 'window', pt: 'janela', shapes: [['r', 470, 50, 170, 120, 'white', 4], ['r', 480, 60, 70, 100, 'sky'], ['r', 560, 60, 70, 100, 'sky']] },
    { k: 'fridge', pt: 'geladeira', shapes: [['r', 660, 110, 110, 300, 'white', 8], ['r', 660, 215, 110, 4, 'grey'], ['r', 745, 140, 8, 50, 'steel', 3], ['r', 745, 240, 8, 70, 'steel', 3]] },
    { k: 'chair', pt: 'cadeira', shapes: [['r', 60, 200, 14, 100, 'wood', 3], ['r', 60, 300, 80, 14, 'wood', 3], ['r', 62, 314, 10, 100, 'dark'], ['r', 128, 314, 10, 100, 'dark']] },
    { k: 'table', pt: 'mesa', shapes: [['r', 150, 270, 320, 18, 'wood', 4], ['r', 165, 288, 14, 130, 'dark'], ['r', 441, 288, 14, 130, 'dark']] },
    { k: 'lamp', pt: 'luminária', shapes: [['l', 310, 2, 310, 60, 'ink', 2], ['p', '270,100 350,100 330,60 290,60', 'yellow'], ['c', 310, 104, 7, 'cream']] },
    { k: 'plate', pt: 'prato', shapes: [['e', 230, 264, 40, 8, 'white'], ['e', 230, 263, 28, 5, 'cream']] },
    { k: 'cup', pt: 'xícara', shapes: [['e', 324, 255, 8, 9, 'blue'], ['r', 290, 240, 30, 30, 'blue', 4]] },
    { k: 'apple', pt: 'maçã', shapes: [['c', 400, 255, 15, 'red'], ['l', 400, 240, 403, 232, 'brown', 3]] },
    { k: 'cat', pt: 'gato', kind: 'animal', shapes: [['l', 258, 395, 236, 372, 'orange', 6], ['e', 300, 395, 45, 22, 'orange'], ['c', 350, 382, 17, 'orange'], ['p', '338,370 344,354 350,368', 'orange'], ['p', '352,368 358,354 364,370', 'orange'], ['c', 344, 380, 2, 'ink'], ['c', 356, 380, 2, 'ink']] },
  ],
  relations: [
    { a: 'plate', rel: 'on', b: 'table' }, { a: 'cup', rel: 'next_to', b: 'plate' }, { a: 'lamp', rel: 'above', b: 'table' },
    { a: 'cat', rel: 'under', b: 'table' }, { a: 'chair', rel: 'left_of', b: 'table' }, { a: 'apple', rel: 'right_of', b: 'cup' },
  ],
  actions: [{ who: 'cat', verb: 'sleep' }],
}

const living: Scene = {
  id: 'sala', v: 1, pt: 'Sala de estar', env: 'casa', w: 800, h: 500, prov,
  bg: [['r', 0, 0, 800, 330, '#e8dccb'], ['r', 0, 330, 800, 170, '#c9a27a']],
  objects: [
    { k: 'sofa', pt: 'sofá', shapes: [['r', 80, 220, 300, 80, 'teal', 14], ['r', 70, 280, 320, 60, 'teal', 10], ['r', 60, 250, 40, 90, 'teal', 10], ['r', 360, 250, 40, 90, 'teal', 10], ['r', 85, 340, 10, 15, 'dark'], ['r', 365, 340, 10, 15, 'dark']] },
    { k: 'cushion', pt: 'almofada', shapes: [['r', 120, 240, 56, 40, 'yellow', 10]] },
    { k: 'clock', pt: 'relógio', shapes: [['c', 230, 110, 32, 'ink'], ['c', 230, 110, 28, 'white'], ['l', 230, 110, 230, 90, 'ink', 3], ['l', 230, 110, 245, 115, 'ink', 3]] },
    { k: 'tv', pt: 'televisão', shapes: [['r', 500, 120, 170, 100, 'ink', 6], ['r', 508, 128, 154, 84, '#3a5068', 3]] },
    { k: 'rug', pt: 'tapete', shapes: [['e', 560, 388, 150, 12, '#b5523b']] },
    { k: 'coffee_table', pt: 'mesa de centro', shapes: [['r', 470, 330, 180, 14, 'wood', 3], ['r', 480, 344, 10, 46, 'dark'], ['r', 630, 344, 10, 46, 'dark']] },
    { k: 'book', pt: 'livro', shapes: [['r', 500, 318, 50, 12, 'red', 2], ['r', 503, 308, 44, 10, 'blue', 2]] },
    { k: 'plant', pt: 'planta', shapes: [['e', 720, 380, 35, 45, 'leaf'], ['e', 700, 395, 20, 30, 'green'], ['e', 742, 392, 20, 30, 'green'], ['p', '690,420 750,420 740,470 700,470', 'orange']] },
    { k: 'dog', pt: 'cachorro', kind: 'animal', shapes: [['e', 440, 420, 32, 16, 'brown'], ['c', 470, 405, 13, 'brown'], ['e', 476, 400, 5, 9, 'dark'], ['c', 474, 403, 2, 'ink']] },
  ],
  relations: [
    { a: 'cushion', rel: 'on', b: 'sofa' }, { a: 'book', rel: 'on', b: 'coffee_table' }, { a: 'rug', rel: 'under', b: 'coffee_table' },
    { a: 'clock', rel: 'above', b: 'sofa' }, { a: 'tv', rel: 'above', b: 'coffee_table' }, { a: 'plant', rel: 'right_of', b: 'coffee_table' },
    { a: 'dog', rel: 'right_of', b: 'sofa' },
  ],
  actions: [{ who: 'dog', verb: 'rest' }],
}

const station: Scene = {
  id: 'estacao', v: 1, pt: 'Estação de trem', env: 'transporte', w: 800, h: 500, prov,
  bg: [['r', 0, 0, 800, 300, 'sky'], ['r', 0, 0, 800, 40, 'steel'], ['r', 0, 290, 800, 12, 'dark'], ['r', 0, 300, 800, 200, '#b9b4ab'], ['l', 0, 318, 800, 318, 'yellow', 4]],
  objects: [
    { k: 'train', pt: 'trem', shapes: [['r', 20, 150, 460, 130, 'red', 14], ['r', 50, 175, 60, 45, 'glass', 4], ['r', 130, 175, 60, 45, 'glass', 4], ['r', 210, 175, 60, 45, 'glass', 4], ['r', 300, 175, 45, 95, '#a8352b', 3], ['r', 370, 175, 60, 45, 'glass', 4], ['r', 20, 240, 460, 8, 'white'], ['c', 80, 284, 15, 'ink'], ['c', 140, 284, 15, 'ink'], ['c', 360, 284, 15, 'ink'], ['c', 420, 284, 15, 'ink']] },
    { k: 'clock', pt: 'relógio', shapes: [['l', 630, 40, 630, 70, 'ink', 3], ['c', 630, 95, 25, 'ink'], ['c', 630, 95, 21, 'white'], ['l', 630, 95, 630, 80, 'ink', 2], ['l', 630, 95, 641, 99, 'ink', 2]] },
    { k: 'board', pt: 'painel de partidas', shapes: [['r', 520, 140, 220, 80, 'ink', 4], ['r', 532, 155, 196, 8, 'yellow'], ['r', 532, 172, 150, 8, 'yellow'], ['r', 532, 189, 170, 8, 'yellow']] },
    { k: 'bench', pt: 'banco', shapes: [['r', 540, 330, 160, 12, 'wood', 3], ['r', 540, 360, 160, 14, 'wood', 3], ['r', 550, 374, 10, 40, 'dark'], ['r', 680, 374, 10, 40, 'dark']] },
    { k: 'suitcase', pt: 'mala', shapes: [['r', 605, 378, 20, 7, 'ink', 2], ['r', 590, 385, 50, 32, 'blue', 4]] },
    { k: 'woman', pt: 'mulher', kind: 'person', shapes: [['r', 746, 388, 11, 50, 'ink'], ['r', 763, 388, 11, 50, 'ink'], ['r', 742, 318, 36, 70, 'purple', 8], ['c', 760, 300, 16, 'skin2'], ['e', 760, 290, 17, 9, 'hair']] },
    { k: 'ticket_machine', pt: 'máquina de bilhetes', shapes: [['r', 440, 320, 60, 110, 'orange', 6], ['r', 452, 335, 36, 26, 'glass', 3], ['r', 458, 375, 24, 5, 'ink']] },
    { k: 'bin', pt: 'lixeira', shapes: [['p', '80,370 120,370 115,430 85,430', 'green'], ['r', 76, 362, 48, 10, 'leaf', 3]] },
    { k: 'pigeon', pt: 'pombo', kind: 'animal', shapes: [['e', 300, 420, 18, 11, 'grey'], ['c', 316, 408, 8, 'grey'], ['p', '323,407 332,409 323,411', 'orange'], ['c', 318, 406, 1.5, 'ink']] },
  ],
  relations: [
    { a: 'clock', rel: 'above', b: 'board' }, { a: 'suitcase', rel: 'under', b: 'bench' }, { a: 'woman', rel: 'next_to', b: 'bench' },
    { a: 'ticket_machine', rel: 'left_of', b: 'bench' }, { a: 'pigeon', rel: 'left_of', b: 'ticket_machine' }, { a: 'board', rel: 'right_of', b: 'train' },
  ],
  actions: [{ who: 'woman', verb: 'wait', obj: 'train' }],
}

const street: Scene = {
  id: 'rua', v: 1, pt: 'Rua', env: 'cidade', w: 800, h: 500, prov,
  bg: [['r', 0, 0, 800, 330, 'sky'], ['r', 0, 330, 800, 50, '#cfc8bb'], ['r', 0, 380, 800, 120, '#5f5f5f'], ['r', 40, 465, 80, 8, 'white'], ['r', 360, 465, 80, 8, 'white'], ['r', 680, 465, 80, 8, 'white']],
  objects: [
    { k: 'sun', pt: 'sol', shapes: [['c', 90, 70, 38, 'yellow']] },
    { k: 'cloud', pt: 'nuvem', shapes: [['e', 300, 70, 50, 22, 'white'], ['e', 340, 60, 40, 24, 'white'], ['e', 270, 78, 30, 15, 'white']] },
    { k: 'house', pt: 'casa', shapes: [['r', 380, 170, 200, 160, '#e7c6a0'], ['p', '360,175 480,90 600,175', 'red'], ['r', 460, 260, 40, 70, 'brown', 3], ['r', 400, 200, 40, 36, 'glass', 3], ['r', 520, 200, 40, 36, 'glass', 3]] },
    { k: 'tree', pt: 'árvore', shapes: [['r', 660, 200, 20, 130, 'brown'], ['c', 670, 165, 50, 'leaf']] },
    { k: 'bicycle', pt: 'bicicleta', shapes: [['c', 745, 356, 14, 'ink'], ['c', 745, 356, 10, '#cfc8bb'], ['c', 785, 356, 14, 'ink'], ['c', 785, 356, 10, '#cfc8bb'], ['l', 745, 356, 762, 334, 'blue', 4], ['l', 762, 334, 785, 356, 'blue', 4], ['l', 762, 334, 778, 334, 'blue', 4], ['r', 755, 326, 14, 5, 'ink', 2]] },
    { k: 'bus_stop', pt: 'ponto de ônibus', shapes: [['r', 296, 240, 8, 140, 'steel'], ['c', 300, 240, 20, 'yellow'], ['c', 300, 240, 13, 'green']] },
    { k: 'man', pt: 'homem', kind: 'person', shapes: [['r', 333, 333, 10, 40, 'ink'], ['r', 347, 333, 10, 40, 'ink'], ['r', 330, 278, 30, 55, 'green', 8], ['c', 345, 262, 14, 'skin']] },
    { k: 'car', pt: 'carro', shapes: [['p', '160,392 185,355 255,355 280,392', 'blue'], ['r', 120, 390, 190, 45, 'blue', 12], ['p', '172,388 190,362 220,362 220,388', 'glass'], ['p', '228,388 228,362 250,362 268,388', 'glass'], ['c', 160, 437, 17, 'ink'], ['c', 270, 437, 17, 'ink']] },
    { k: 'traffic_light', pt: 'semáforo', shapes: [['r', 40, 220, 8, 160, 'ink'], ['r', 28, 160, 32, 70, 'ink', 5], ['c', 44, 178, 9, 'red'], ['c', 44, 196, 9, 'yellow'], ['c', 44, 214, 9, 'green']] },
  ],
  relations: [
    { a: 'sun', rel: 'left_of', b: 'cloud' }, { a: 'tree', rel: 'next_to', b: 'house' }, { a: 'bicycle', rel: 'next_to', b: 'tree' },
    { a: 'man', rel: 'next_to', b: 'bus_stop' }, { a: 'traffic_light', rel: 'left_of', b: 'car' }, { a: 'house', rel: 'right_of', b: 'bus_stop' },
  ],
  actions: [{ who: 'man', verb: 'wait', obj: 'bus_stop' }, { who: 'car', verb: 'drive' }],
}

const market: Scene = {
  id: 'feira', v: 1, pt: 'Feira', env: 'compras', w: 800, h: 500, prov,
  bg: [['r', 0, 0, 800, 380, '#f1e7d0'], ['r', 0, 380, 800, 120, '#d8c9a8'], ['r', 130, 110, 10, 150, 'dark'], ['r', 660, 110, 10, 150, 'dark']],
  objects: [
    { k: 'awning', pt: 'toldo', shapes: [['r', 120, 60, 560, 50, 'red'], ['r', 120, 60, 80, 50, 'white'], ['r', 280, 60, 80, 50, 'white'], ['r', 440, 60, 80, 50, 'white'], ['r', 600, 60, 80, 50, 'white']] },
    { k: 'seller', pt: 'vendedora', kind: 'person', shapes: [['r', 575, 192, 50, 68, 'blue', 10], ['r', 585, 205, 30, 55, 'white', 4], ['c', 600, 170, 20, 'skin'], ['e', 600, 158, 20, 10, 'hair']] },
    { k: 'stall', pt: 'barraca', shapes: [['r', 130, 260, 540, 20, 'wood', 3], ['r', 140, 280, 520, 100, '#c18a52', 3]] },
    { k: 'tomatoes', pt: 'tomates', shapes: [['c', 180, 247, 13, 'red'], ['c', 206, 247, 13, 'red'], ['c', 232, 247, 13, 'red'], ['c', 193, 226, 13, 'red'], ['c', 219, 226, 13, 'red']] },
    { k: 'bananas', pt: 'bananas', shapes: [['e', 300, 248, 28, 10, 'yellow'], ['e', 305, 238, 26, 9, 'yellow'], ['e', 310, 229, 22, 8, 'yellow']] },
    { k: 'sign', pt: 'etiqueta de preço', shapes: [['l', 310, 210, 310, 222, 'ink', 2], ['r', 290, 188, 40, 22, 'white', 2], ['r', 296, 196, 28, 5, 'ink']] },
    { k: 'bread', pt: 'pão', shapes: [['e', 400, 242, 40, 18, '#c98b4a'], ['l', 380, 236, 388, 248, 'cream', 3], ['l', 398, 234, 406, 248, 'cream', 3], ['l', 416, 236, 424, 248, 'cream', 3]] },
    { k: 'scale', pt: 'balança', shapes: [['r', 480, 240, 80, 20, 'steel', 4], ['e', 520, 232, 34, 6, 'grey'], ['c', 520, 250, 6, 'white']] },
    { k: 'basket', pt: 'cesta', shapes: [['l', 50, 390, 80, 360, 'brown', 4], ['l', 80, 360, 110, 390, 'brown', 4], ['p', '40,390 120,390 110,440 50,440', 'wood']] },
  ],
  relations: [
    { a: 'awning', rel: 'above', b: 'stall' }, { a: 'tomatoes', rel: 'on', b: 'stall' }, { a: 'bananas', rel: 'next_to', b: 'tomatoes' },
    { a: 'bread', rel: 'on', b: 'stall' }, { a: 'scale', rel: 'right_of', b: 'bread' }, { a: 'basket', rel: 'left_of', b: 'stall' },
    { a: 'sign', rel: 'above', b: 'bananas' },
  ],
  actions: [{ who: 'seller', verb: 'sell', obj: 'bread' }],
}

// ---- fatia 3 (2026-12-03): três cenas de viagem, o uso que o Caio mais quer nos 25 idiomas ----
const prov3 = { by: 'claude-autor' as const, date: '2026-12-03', note: 'W07 fatia 3, cenas de viagem desenhadas à mão em primitivas' }

const airport: Scene = {
  id: 'aeroporto', v: 1, pt: 'Aeroporto', env: 'viagem', w: 800, h: 500, prov: prov3,
  bg: [['r', 0, 0, 800, 330, '#e6e9ec'], ['r', 0, 330, 800, 170, '#c9ccd0'], ['l', 0, 330, 800, 330, 'steel', 3]],
  objects: [
    { k: 'window', pt: 'janela', shapes: [['r', 30, 40, 400, 170, 'steel', 6], ['r', 40, 50, 380, 150, 'sky']] },
    { k: 'airplane', pt: 'avião', shapes: [['p', '135,122 118,92 140,92 168,118', 'white'], ['e', 240, 125, 110, 16, 'white'], ['p', '225,128 200,165 222,165 262,128', 'grey'], ['c', 335, 122, 6, 'glass'], ['r', 180, 120, 120, 3, 'blue']] },
    { k: 'sign', pt: 'placa', shapes: [['l', 560, 30, 560, 60, 'ink', 2], ['l', 680, 30, 680, 60, 'ink', 2], ['r', 520, 60, 200, 50, 'blue', 6], ['p', '538,92 562,80 566,86 548,96', 'white'], ['r', 590, 76, 110, 8, 'white'], ['r', 590, 90, 80, 6, 'white']] },
    { k: 'clerk', pt: 'atendente', kind: 'person', shapes: [['r', 590, 195, 56, 60, 'teal', 10], ['c', 618, 175, 20, 'skin2'], ['e', 618, 162, 20, 9, 'hair']] },
    { k: 'counter', pt: 'balcão de check-in', shapes: [['r', 480, 250, 260, 20, 'wood', 4], ['r', 490, 270, 240, 110, '#8a6a4e', 3], ['r', 600, 300, 60, 40, '#a8835f', 3]] },
    { k: 'passport', pt: 'passaporte', shapes: [['r', 515, 232, 26, 18, '#7a1f3d', 2], ['c', 528, 241, 4, 'cream']] },
    { k: 'passenger', pt: 'passageiro', kind: 'person', shapes: [['r', 343, 360, 12, 60, 'ink'], ['r', 360, 360, 12, 60, 'ink'], ['r', 338, 290, 40, 72, 'orange', 8], ['c', 358, 272, 16, 'skin']] },
    { k: 'suitcase', pt: 'mala', shapes: [['r', 410, 330, 6, 40, 'steel', 2], ['r', 390, 368, 46, 56, 'purple', 6], ['c', 398, 428, 5, 'ink'], ['c', 428, 428, 5, 'ink']] },
  ],
  relations: [
    { a: 'airplane', rel: 'in', b: 'window' }, { a: 'sign', rel: 'above', b: 'counter' }, { a: 'passport', rel: 'on', b: 'counter' },
    { a: 'suitcase', rel: 'next_to', b: 'passenger' }, { a: 'passenger', rel: 'left_of', b: 'counter' }, { a: 'window', rel: 'left_of', b: 'sign' },
  ],
  actions: [{ who: 'clerk', verb: 'check', obj: 'passport' }, { who: 'passenger', verb: 'wait' }],
}

const hotel: Scene = {
  id: 'hotel', v: 1, pt: 'Quarto de hotel', env: 'viagem', w: 800, h: 500, prov: prov3,
  bg: [['r', 0, 0, 800, 320, '#e9dfd0'], ['r', 0, 320, 800, 180, '#b88f68'], ['l', 0, 320, 800, 320, 'dark', 3]],
  objects: [
    { k: 'wardrobe', pt: 'armário', shapes: [['r', 30, 90, 150, 300, 'wood', 6], ['l', 105, 100, 105, 380, 'dark', 3], ['c', 95, 240, 5, 'cream'], ['c', 115, 240, 5, 'cream']] },
    { k: 'picture', pt: 'quadro', shapes: [['r', 300, 80, 140, 90, 'dark', 3], ['r', 308, 88, 124, 74, '#cfe3d2'], ['p', '308,162 360,110 400,150 432,125 432,162', 'leaf'], ['c', 410, 106, 9, 'yellow']] },
    { k: 'bed', pt: 'cama', shapes: [['r', 230, 200, 280, 90, 'dark', 8], ['r', 220, 270, 330, 60, 'white', 8], ['r', 320, 272, 230, 58, 'blue', 8], ['r', 228, 330, 12, 30, 'dark'], ['r', 530, 330, 12, 30, 'dark']] },
    { k: 'pillow', pt: 'travesseiro', shapes: [['r', 240, 248, 70, 30, 'cream', 12]] },
    { k: 'towel', pt: 'toalha', shapes: [['r', 420, 256, 60, 16, 'pink', 4], ['r', 420, 266, 60, 4, 'white']] },
    { k: 'nightstand', pt: 'criado-mudo', shapes: [['r', 580, 280, 100, 90, 'wood', 4], ['r', 592, 318, 76, 4, 'dark'], ['c', 630, 340, 4, 'cream']] },
    { k: 'lamp', pt: 'abajur', shapes: [['r', 626, 212, 8, 54, 'steel'], ['p', '600,215 660,215 648,180 612,180', 'yellow'], ['e', 630, 270, 22, 8, 'dark']] },
    { k: 'key', pt: 'chave', shapes: [['c', 664, 272, 6, '#c9a227'], ['l', 670, 272, 682, 272, '#c9a227', 3]] },
  ],
  relations: [
    { a: 'pillow', rel: 'on', b: 'bed' }, { a: 'towel', rel: 'on', b: 'bed' }, { a: 'lamp', rel: 'on', b: 'nightstand' },
    { a: 'key', rel: 'next_to', b: 'lamp' }, { a: 'nightstand', rel: 'right_of', b: 'bed' }, { a: 'picture', rel: 'above', b: 'bed' },
    { a: 'wardrobe', rel: 'left_of', b: 'bed' },
  ],
  actions: [],
}

const restaurant: Scene = {
  id: 'restaurante', v: 1, pt: 'Restaurante', env: 'viagem', w: 800, h: 500, prov: prov3,
  bg: [['r', 0, 0, 800, 320, '#efe2cf'], ['r', 0, 320, 800, 180, '#a0764f'], ['l', 0, 320, 800, 320, 'dark', 3], ['r', 0, 150, 800, 8, '#d9c4a3']],
  objects: [
    { k: 'chair', pt: 'cadeira', shapes: [['r', 150, 220, 14, 110, 'wood', 3], ['r', 150, 320, 90, 14, 'wood', 3], ['r', 152, 334, 10, 92, 'dark'], ['r', 228, 334, 10, 92, 'dark']] },
    { k: 'customer', pt: 'cliente', kind: 'person', shapes: [['r', 200, 314, 52, 14, 'ink'], ['r', 240, 314, 12, 70, 'ink'], ['r', 175, 240, 48, 80, 'green', 10], ['c', 199, 222, 18, 'skin'], ['e', 199, 210, 18, 8, 'hair']] },
    { k: 'table', pt: 'mesa', shapes: [['r', 250, 280, 300, 16, 'cream', 3], ['r', 250, 296, 300, 40, 'cream', 2], ['r', 270, 336, 12, 90, 'dark'], ['r', 518, 336, 12, 90, 'dark']] },
    { k: 'menu', pt: 'cardápio', shapes: [['r', 300, 244, 36, 36, 'red', 2], ['r', 306, 252, 24, 4, 'cream'], ['r', 306, 260, 18, 3, 'cream'], ['r', 306, 266, 20, 3, 'cream']] },
    { k: 'glass', pt: 'copo', shapes: [['p', '400,250 420,250 417,280 403,280', '#cfe6f2'], ['p', '402,262 418,262 417,280 403,280', 'sky']] },
    { k: 'bottle', pt: 'garrafa', shapes: [['r', 440, 232, 22, 48, 'leaf', 5], ['r', 446, 218, 10, 16, 'leaf', 2], ['r', 442, 248, 18, 14, 'cream', 2]] },
    { k: 'bill', pt: 'conta', shapes: [['r', 490, 258, 30, 22, 'white', 1], ['r', 494, 263, 22, 2, 'ink'], ['r', 494, 268, 16, 2, 'ink'], ['r', 494, 274, 20, 2, 'ink']] },
    { k: 'waiter', pt: 'garçom', kind: 'person', shapes: [['r', 612, 350, 13, 70, 'ink'], ['r', 630, 350, 13, 70, 'ink'], ['r', 606, 270, 44, 82, 'white', 8], ['r', 614, 280, 28, 70, 'ink', 6], ['p', '620,272 636,272 628,280', 'red'], ['c', 628, 250, 17, 'skin2']] },
  ],
  relations: [
    { a: 'menu', rel: 'on', b: 'table' }, { a: 'glass', rel: 'on', b: 'table' }, { a: 'bottle', rel: 'next_to', b: 'glass' },
    { a: 'bill', rel: 'on', b: 'table' }, { a: 'chair', rel: 'left_of', b: 'table' }, { a: 'waiter', rel: 'right_of', b: 'table' },
  ],
  actions: [{ who: 'customer', verb: 'read', obj: 'menu' }],
}

export const SCENES: Scene[] = [kitchen, living, station, street, market, airport, hotel, restaurant]
export const sceneById = (id: string) => SCENES.find(s => s.id === id)
