// Ecos da aventura #318: apenas apresentação de fatos do save existente.
// Não há estado paralelo de vínculo, casa, inventário, revisão ou recompensas.
import type { BondWorld } from '../bonds'
import { expostosDe, type CasaState } from '../casa'
import { count, type Inventory } from '../items'
import type { PilotLevel } from '../pilot'
import type { Origin, Provenance } from '../provenance'
import type { Run } from '../quest'
import type { Fala, StoryScene } from '../stories'
import {
  ESTRELA_ID, FOTO_ID, LANTERNA_BILHETE, LANTERNA_CAP1, LANTERNA_CAP2, LANTERNA_CENAS, LANTERNA_ID,
} from './lanterna'

export const itemDaLanterna = (id: string) => [LANTERNA_ID, FOTO_ID, ESTRELA_ID].includes(id)

export function origemDaLanterna(id: string, origem?: Origin): string | undefined {
  if (id === LANTERNA_ID && origem?.quest === LANTERNA_CAP1)
    return origem.com === 'frau-sommer'
      ? 'Frau Sommer colocou a lanterna nas suas mãos, na oficina. Herr Brandt a tinha trazido de uma caixa antiga.'
      : 'A lanterna que Sommer separou para você na oficina, vinda de uma caixa antiga do Antiquariat Brandt.'
  if (id === FOTO_ID && origem?.quest === LANTERNA_CAP1)
    return 'Você deixou a luz na janela de Frau Sommer. Ela emoldurou para você a cópia que a Dr. Lenz encontrou no Stadtarchiv.'
  if (id === ESTRELA_ID && origem?.quest === LANTERNA_CAP2 && origem.com === 'toni-wehrle')
    return 'Toni Wehrle entalhou esta estrela para você na banca do Weihnachtsmarkt, depois de ouvir a história da segunda cadeira.'
  return undefined
}

function destinoDaLanterna(inv: Inventory, prov: Provenance, w?: BondWorld | null) {
  // A devolução foi uma operação protegida e idempotente. A foto pode ter sido
  // vendida depois; isso não apaga a escolha nem põe a luz de volta na Bolsa.
  if (prov[FOTO_ID]?.quest === LANTERNA_CAP1 || inv.ops.includes('quest:lanterna-1@1:destino-lanterna')) return 'oficina'
  if (prov[LANTERNA_ID]?.quest === LANTERNA_CAP1) return 'casa'
  const fato = [...(w?.bonds['frau-sommer']?.memoria || [])].reverse().find(m => m.fato === 'lanterna-na-oficina' || m.fato === 'lanterna-em-casa')
  return fato?.fato === 'lanterna-na-oficina' ? 'oficina' : fato?.fato === 'lanterna-em-casa' ? 'casa' : undefined
}

const entreDatas = (antes: string | undefined, hoje: string) => {
  if (!antes || !/^\d{4}-\d{2}-\d{2}$/.test(antes) || !Number.isFinite(Date.parse(antes)) || new Date(antes).toISOString().slice(0, 10) !== antes) return undefined
  const dias = (Date.parse(hoje) - Date.parse(antes)) / 86400000
  return Number.isSafeInteger(dias) && dias > 0 ? dias : undefined
}

/** O tempo citado é desde a escolha na oficina, não a última entrada no app
 * (nem uma suposta ausência de todas as outras histórias com a mesma NPC). */
export function cenaDaVolta(level: PilotLevel, inv: Inventory, prov: Provenance, w: BondWorld | null, hoje: string): StoryScene {
  const base = LANTERNA_CENAS.reencontro[level]
  const destino = destinoDaLanterna(inv, prov, w)
  if (!destino) return base
  const fato = destino === 'casa' ? 'lanterna-em-casa' : 'lanterna-na-oficina'
  const ultima = [...(w?.bonds['frau-sommer']?.memoria || [])].reverse().find(m => m.fato === fato)
  // Saves anteriores a #368 não tinham data da escolha. A data da troca pela
  // foto é precisa; para a original (posse anterior à escolha), não inventar dias.
  const dias = entreDatas(ultima?.quando || (destino === 'oficina' ? prov[FOTO_ID]?.quando : undefined), hoje)
  const deQuando = dias === 1 ? 'Gestern' : dias ? `Vor ${dias} Tagen` : 'Damals'
  const ptQuando = dias === 1 ? 'Ontem' : dias ? `Há ${dias} dias` : 'Naquela vez'
  const inicio = destino === 'casa'
    ? { de: `${deQuando} haben Sie die Laterne mit nach Hause genommen.`, pt: `${ptQuando} você levou a lanterna para casa.` }
    : { de: `${deQuando} haben Sie mir die Laterne hiergelassen.`, pt: `${ptQuando} você deixou a lanterna aqui comigo.` }
  const detalhe = destino === 'casa'
    ? level === 'A0'
      ? { de: 'Jetzt steht das Foto hier am Fenster.', pt: 'Agora a foto fica aqui na janela.' }
      : { de: 'Seitdem steht das Foto am Fenster. Die Leute bleiben stehen und schauen sich Emils Werkbank an.', pt: 'Desde então a foto fica na janela. As pessoas param para olhar a bancada de Emil.' }
    : level === 'A0'
      ? { de: 'Sehen Sie? Sie steht wieder am Fenster. Eine Nachbarin kam schon zum Tee.', pt: 'Está vendo? Ela voltou à janela. Uma vizinha já veio tomar chá.' }
      : { de: 'Eine Nachbarin blieb neulich vor dem roten Licht stehen. Ich habe ihr einfach eine Tasse hingestellt.', pt: 'Outro dia uma vizinha parou diante da luz vermelha. Eu simplesmente lhe servi uma xícara.' }
  const posse = destino === 'casa' && count(inv, LANTERNA_ID)
    ? { de: 'Hat sie bei Ihnen schon einen schönen Ort?', pt: 'Ela já tem um cantinho aí na sua casa?' }
    : destino === 'oficina' && count(inv, FOTO_ID)
      ? { de: 'Und Ihr Foto? Ist es gut angekommen?', pt: 'E a sua foto? Chegou bem?' }
      : null
  return {
    ...base,
    contexto: 'A campainha toca. Sommer limpa as mãos no avental e abre a porta antes que você bata de novo. O bule já está na bancada.',
    fala: ['Ach, schön, dass Sie wieder da sind!', inicio.de, detalhe.de, posse?.de, 'Der Brief ist da. Setzen Sie sich doch.'].filter(Boolean).join(' '),
    glosa: ['Ah, que bom que você voltou!', inicio.pt, detalhe.pt, posse?.pt, 'A carta chegou. Sente-se, por favor.'].filter(Boolean).join(' '),
  }
}

// O bilhete é um vestígio na Casa, não um item comprável, um prêmio ou um card.
// A própria passagem da carta é a fonte. Saves antigos já além dela também
// podem ver o epílogo, sem migrar nem reexecutar recompensas.
export function temBilheteDaLanterna(run: Run) {
  return run.quest === LANTERNA_CAP2 && (run.flags.includes(LANTERNA_BILHETE) || ['segredo', 'cha', 'mercado', 'fim', 'fim_mercado'].includes(run.no))
}
export function bilheteDaLanterna(level: PilotLevel): Fala {
  return level === 'A0'
    ? { de: 'Kommen Sie wieder! Einfach klingeln. Der Tee ist da.\n— Sommer', pt: 'Volte sempre! É só tocar a campainha. Tem chá.\n— Sommer' }
    : { de: 'Auch wenn die Werkstatt schon zu ist: Klingeln Sie ruhig. Für eine Tasse Tee ist Zeit.\n— Sommer', pt: 'Mesmo se a oficina já estiver fechada: pode tocar a campainha. Há tempo para uma xícara de chá.\n— Sommer' }
}

/** Só comenta algo que está de fato à vista, na casa reconciliada, quando a
 * visita existente selecionou Sommer ou Toni. Não exige que o jogador explique a origem. */
export function visitaDaLanterna(st: CasaState, prov: Provenance, npc: string, level: PilotLevel): { item: string; fala: Fala } | undefined {
  const expostos = expostosDe(st)
  if (npc === 'toni-wehrle' && expostos.includes(ESTRELA_ID) && prov[ESTRELA_ID]?.quest === LANTERNA_CAP2 && prov[ESTRELA_ID]?.com === npc) {
    return { item: ESTRELA_ID, fala: level === 'A0'
      ? { de: 'Da ist mein kleiner Stern! Schön, dass er hier ist.', pt: 'Ali está minha estrelinha! Que bom que ela está aqui.' }
      : { de: 'Ach, der kleine Stern hat bei Ihnen ein Zuhause gefunden! Ich habe noch ein Stück von demselben Holz in meiner Werkstatt.', pt: 'Ah, a estrelinha encontrou um lar com você! Ainda tenho um pedaço dessa mesma madeira na oficina.' } }
  }
  if (npc !== 'frau-sommer') return
  const item = expostos.find(id => (id === LANTERNA_ID || id === FOTO_ID) && prov[id]?.quest === LANTERNA_CAP1 && prov[id]?.com === npc)
  if (!item) return
  const fala = item === LANTERNA_ID
    ? level === 'A0'
      ? { de: 'Ach, die rote Laterne! Hier sieht sie schön aus. Bei mir am Fenster steht jetzt das Foto.', pt: 'Ah, a lanterna vermelha! Fica bonita aqui. Na minha janela agora fica a foto.' }
      : { de: 'Ach, da ist sie ja! Das rote Glas sieht hier ganz anders aus. Jetzt weiß ich, wo die Laterne ein neues Zuhause gefunden hat.', pt: 'Ah, lá está ela! O vidro vermelho fica bem diferente aqui. Agora sei onde a lanterna encontrou um novo lar.' }
    : level === 'A0'
      ? { de: 'Da ist unser Foto! Bei mir am Fenster leuchtet die Laterne. Schön, dass Sie das Foto hier haben.', pt: 'Ali está a nossa foto! Na minha janela brilha a lanterna. Que bom que você tem a foto aqui.' }
      : { de: 'Sie haben das Foto wirklich aufgestellt! Drüben in der Werkstatt leuchtet die Laterne, und hier bei Ihnen sehe ich wieder Emils alten Stuhl.', pt: 'Você pôs mesmo a foto à vista! Lá na oficina a lanterna brilha, e aqui com você vejo de novo a antiga cadeira de Emil.' }
  return { item, fala }
}

export function memoriaDaSegundaCadeira(inv: Inventory, prov: Provenance, w: BondWorld, level: PilotLevel): Fala {
  const destino = destinoDaLanterna(inv, prov, w)
  const inicio = destino === 'casa'
    ? level === 'A0'
      ? { de: 'Sie haben die Laterne mitgenommen. Das Foto steht noch am Fenster.', pt: 'Você levou a lanterna. A foto continua na janela.' }
      : { de: 'Das Foto steht noch am Fenster, seit Sie die Laterne mitgenommen haben.', pt: 'A foto continua na janela, desde que você levou a lanterna.' }
    : destino === 'oficina'
      ? level === 'A0'
        ? { de: 'Die Laterne steht wieder hier. Danke, dass Sie sie hiergelassen haben.', pt: 'A lanterna voltou para cá. Obrigada por deixá-la aqui.' }
        : { de: 'Seit Sie die Laterne hiergelassen haben, leuchtet das Fenster wieder rot.', pt: 'Desde que você deixou a lanterna aqui, a janela voltou a brilhar em vermelho.' }
      : { de: '', pt: '' }
  return { de: `${inicio.de} Klingeln Sie ruhig. Der zweite Stuhl bleibt da.`.trim(), pt: `${inicio.pt} Pode tocar a campainha. A segunda cadeira vai ficar aqui.`.trim() }
}
