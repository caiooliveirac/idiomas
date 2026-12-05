// Frente "coleções, loot e economia", fatia 2: o herbário de inverno da Floresta Negra e dos Vosges.
// A atividade: achar plantas de inverno em Freiburg e em Saint-Claire (França), reconhecer a certa pelo guia
// de campo, prensar com papel (comprado ou tirado das páginas do livro de receitas velho) e esperar um dia
// para a planta secar. Com as sete, você monta o herbário. As duas plantas francesas pedem a viagem de trem
// (passagem de ida e volta) ou uma troca pelo correio com a florista de Saint-Claire, intermediada pelo
// Herr Faller (um postal repetido da Greta vai, uma planta já prensada volta).
// A língua: o verbete do guia em alemão (Freiburg) ou em francês (Saint-Claire) diz como reconhecer a planta;
// as opções descrevem o que você vê. Plantas e características reais, todas de inverno; ninguém come nada.
import type { ItemDef } from '../items'
import type { CollectionDef } from '../collections'
import type { LootFala } from './loot'

export interface Planta {
  id: string // id curto; os itens são loot-planta-<id> (fresca) e loot-herbar-<id> (prensada)
  lingua: 'de' | 'fr'
  lugar: string
  nome: string // na língua do lugar
  pt: string
  guia: LootFala
}

const g = (fala: string, glosa: string, opcoes: string[], porque: string[]): LootFala => ({ fala, glosa, pergunta: 'Qual destas é a planta do guia?', opcoes, certa: 0, porque })

export const PLANTAS: Planta[] = [
  { id: 'efeu', lingua: 'de', lugar: 'muralha do Schwabentor', nome: 'Efeu', pt: 'hera',
    guia: g('Efeu: klettert an Mauern und Bäumen. Die Blätter bleiben auch im Winter grün und haben drei bis fünf Spitzen.', 'Hera: sobe em muros e árvores. As folhas ficam verdes também no inverno e têm de três a cinco pontas.',
      ['A trepadeira no muro, folhas verde-escuras com pontas', 'O arbusto de folhas brilhantes com espinhos', 'O musgo baixinho entre as pedras'],
      ['Isso: "klettert an Mauern" = sobe nos muros; "drei bis fünf Spitzen" = três a cinco pontas.', 'Folhas com espinho seriam "stachelig"; o guia fala de pontas ("Spitzen") e de subir no muro.', 'Musgo não sobe no muro nem tem folhas com pontas.']) },
  { id: 'stechpalme', lingua: 'de', lugar: 'jardim da frente na Konviktstraße', nome: 'Stechpalme', pt: 'azevinho',
    guia: g('Stechpalme: ein Strauch mit glänzenden, stacheligen Blättern. Im Winter trägt er rote Beeren.', 'Azevinho: um arbusto de folhas brilhantes e espinhosas. No inverno dá frutinhas vermelhas.',
      ['O arbusto de folhas brilhantes e espinhosas, com frutinhas vermelhas', 'A trepadeira verde no muro', 'O arbusto sem folhas, com frutinhas brancas'],
      ['Isso: "glänzend" = brilhante, "stachelig" = espinhoso, "rote Beeren" = frutinhas vermelhas.', 'A trepadeira não é um "Strauch" (arbusto) e não tem frutinhas vermelhas.', 'As frutinhas do guia são vermelhas ("rote"), e as folhas ficam no inverno.']) },
  { id: 'mistel', lingua: 'de', lugar: 'árvores do Augustinerplatz', nome: 'Mistel', pt: 'visco',
    guia: g('Mistel: wächst nicht im Boden, sondern hoch oben auf Bäumen. Sie ist rund wie eine Kugel und hat weiße Beeren.', 'Visco: não cresce no chão, mas lá no alto das árvores. É redondo como uma bola e tem frutinhas brancas.',
      ['A bola verde no alto da árvore, com frutinhas brancas', 'O ninho de pássaro no galho', 'O arbusto redondo no canteiro, com frutinhas vermelhas'],
      ['Isso: "nicht im Boden, sondern auf Bäumen" = não no chão, mas nas árvores; "weiße Beeren" = frutinhas brancas.', 'Ninho não tem frutinhas ("Beeren"); o guia descreve uma planta.', 'O guia diz que não cresce no chão ("nicht im Boden"), e as frutinhas são brancas.']) },
  { id: 'tanne', lingua: 'de', lugar: 'trilha do Schlossberg', nome: 'Weißtanne', pt: 'abeto-branco',
    guia: g('Weißtanne: flache Nadeln, auf der Unterseite zwei weiße Streifen. Der Baum des Schwarzwalds.', 'Abeto-branco: agulhas achatadas, com duas listras brancas embaixo. A árvore da Floresta Negra.',
      ['O galho de agulhas achatadas, com listras brancas por baixo', 'O galho de agulhas finas e longas, em tufos de duas', 'O galho de agulhas curtas e pontudas que espetam'],
      ['Isso: "flache Nadeln" = agulhas achatadas; "zwei weiße Streifen" = duas listras brancas.', 'Agulhas longas em pares são de pinheiro ("Kiefer"); o guia fala de agulhas achatadas.', 'Agulhas que espetam são de espruce ("Fichte"); o guia diz achatadas e com listras brancas.']) },
  { id: 'kastanie', lingua: 'de', lugar: 'chão do Schlossberg', nome: 'Edelkastanie', pt: 'castanheiro (o ouriço)',
    guia: g('Edelkastanie: die Früchte stecken in einer stacheligen Hülle, wie ein kleiner Igel. Im Herbst und Winter liegt sie auf dem Weg.', 'Castanheiro: as castanhas ficam numa casca espinhosa, como um pequeno ouriço. No outono e no inverno ela fica caída no caminho.',
      ['A casca cheia de espinhos caída no caminho', 'A bolota lisa com chapeuzinho', 'A pinha marrom de escamas'],
      ['Isso: "stachelige Hülle" = casca espinhosa; "wie ein kleiner Igel" = como um pequeno ouriço.', 'A bolota lisa é do carvalho ("Eichel"); o guia fala de espinhos.', 'Pinha é de conífera ("Zapfen"); o guia fala de uma casca espinhosa.']) },
  { id: 'bruyere', lingua: 'fr', lugar: 'colina de Saint-Claire', nome: "bruyère d'hiver", pt: 'urze-de-inverno',
    guia: g("Bruyère d'hiver : petit arbuste aux fleurs roses. Elle fleurit en plein hiver, même sous la neige.", 'Urze-de-inverno: arbustinho de flores rosas. Floresce em pleno inverno, mesmo debaixo da neve.',
      ['O arbustinho de flores rosas, florido no frio', 'O arbusto alto de flores amarelas', 'A planta seca e sem flor, esperando a primavera'],
      ['Isso: "fleurs roses" = flores rosas; "fleurit en plein hiver" = floresce em pleno inverno.', '"Petit arbuste" é arbustinho, e as flores são rosas ("roses"), não amarelas.', 'O guia diz que ela floresce no inverno ("fleurit en plein hiver").']) },
  { id: 'fragon', lingua: 'fr', lugar: 'bosque atrás da praça de Saint-Claire', nome: 'petit houx', pt: 'gilbardeira',
    guia: g('Petit houx : feuilles dures et piquantes. Sa baie rouge pousse au milieu de la feuille.', 'Gilbardeira: folhas duras e espinhosas. A frutinha vermelha nasce no meio da folha.',
      ['A plantinha espinhosa com a frutinha vermelha no meio da folha', 'O arbusto com cachos de frutinhas vermelhas nos galhos', 'A planta macia de frutinhas pretas'],
      ['Isso: "piquantes" = espinhosas; "au milieu de la feuille" = no meio da folha.', 'Frutinhas em cacho nos galhos são do azevinho grande; o guia diz no meio da folha.', 'O guia diz folhas duras ("dures") e frutinha vermelha ("rouge").']) },
]

export const PAPEL = 'loot-loeschpapier'
export const PRECO_PAPEL = 1
export const PAPEL_DO_LIVRO = 3 // o livro de receitas velho rende 3 folhas de papel de prensa
export const PASSAGEM = 6 // trem Freiburg ↔ Saint-Claire, ida e volta no mesmo dia
export const fresca = (id: string) => `loot-planta-${id}`
export const prensada = (id: string) => `loot-herbar-${id}`

export const HERBARIO_ITEMS: ItemDef[] = [
  ...PLANTAS.map(p => ({ id: fresca(p.id), kind: 'materia' as const, nome: p.nome, glosa: `${p.pt}, fresca (precisa prensar)`, origem: p.lugar, usos: ['loot-prensa'], raridade: 'comum' as const, unico: true })),
  ...PLANTAS.map(p => ({ id: prensada(p.id), kind: 'documento' as const, nome: `${p.nome}, gepresst`, glosa: `${p.pt} prensada, ${p.lingua === 'fr' ? 'de Saint-Claire' : 'de Freiburg'}`, origem: 'prensa', usos: ['loot-herbario'], raridade: (p.lingua === 'fr' ? 'incomum' : 'comum') as ItemDef['raridade'], unico: true })),
  { id: PAPEL, kind: 'materia', nome: 'Löschpapier', glosa: 'folha de papel mata-borrão, para prensar plantas', origem: 'papelaria', usos: ['loot-prensa'], raridade: 'comum' },
  { id: 'loot-herbarium', kind: 'objeto', nome: 'Winterherbarium', glosa: 'herbário de inverno: cinco plantas de Freiburg e duas de Saint-Claire', origem: 'montagem', usos: ['casa'], raridade: 'raro', unico: true },
]

export const HERBARIO_COL: CollectionDef = {
  id: 'loot-herbario', nome: 'Herbário de inverno (Freiburg e Saint-Claire)', produto: 'loot-herbarium',
  desbloqueia: ['o Botanischer Garten quer o seu herbário para a vitrine de inverno'],
  pecas: PLANTAS.map(p => ({ item: prensada(p.id), pista: `${p.pt}: ${p.lugar}${p.lingua === 'fr' ? ' (trem ou correio pelo Herr Faller)' : ''}; depois, prensar por um dia` })),
}
