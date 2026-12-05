// Classes (RPG-20, direção §13): aprendiz de um mestre, escolhido pelo Caio em 05/12/2026 depois de jogar
// os três protótipos (A pelo uso, B aprendiz de mestre, C origem). Como a troca de classe do Ragnarok, sem
// combate: você pede ao mestre, cumpre o teste dele (feito de ações reais do jogo) e vira aprendiz. O ofício
// dá +1 na skill dele, que vale na bancada, na oficina e em toda rota de história que pede skill. O Job Lv
// sobe com as ações do ofício. Trocar de mestre a qualquer hora não tira nada: as skills ficam.
// Nomes de ofício provisórios até o playtest. Nada paga XP (D-84); o euro não entra (D-91).
import type { SkillLog } from './skills'

export interface Oficio {
  id: string
  nome: string // provisório
  skill: string // skill que recebe +1
  mestre: { npc: string; nome: string; lugar: string }
  teste: { texto: string; conta: (s: Progresso) => number; precisa: number }
}

// O que o teste do mestre mede: só ações já registradas no jogo.
export interface Progresso { skills: SkillLog; pareceresCertos: number; turnosBanca?: number }

export const OFICIOS: Oficio[] = [
  {
    id: 'antiquario', nome: 'Antiquário', skill: 'avaliacao',
    mestre: { npc: 'herr-brandt', nome: 'Herr Brandt', lugar: 'Antiquariat Brandt' },
    teste: { texto: 'acertar 3 objetos na bancada', conta: p => p.pareceresCertos, precisa: 3 },
  },
  {
    id: 'investigador', nome: 'Investigador', skill: 'investigacao',
    mestre: { npc: 'dr-lenz', nome: 'Dr. Lenz', lugar: 'arquivo da cidade' },
    teste: { texto: 'ler 4 documentos, marcas, etiquetas ou bilhetes diferentes', conta: p => p.skills.investigacao?.length || 0, precisa: 4 },
  },
  {
    id: 'restaurador', nome: 'Restaurador', skill: 'fabricacao',
    mestre: { npc: 'frau-sommer', nome: 'Frau Sommer', lugar: 'oficina na Konviktstraße' },
    teste: { texto: 'fazer 2 consertos sem passo fora de ordem', conta: p => (p.skills.fabricacao || []).filter(k => k.startsWith('oficina:') && k.endsWith(':montagem')).length, precisa: 2 },
  },
  {
    id: 'comerciante', nome: 'Comerciante', skill: 'barganha',
    mestre: { npc: 'frau-yilmaz', nome: 'Frau Yilmaz', lugar: 'banca de frutas do Münstermarkt' },
    // a banca dela é jogada na aba Casa (banca.ts, frente de casa e patrimônio): o teste lê os turnos de lá
    teste: { texto: 'cobrir 2 turnos inteiros na banca dela (aba Casa)', conta: p => p.turnosBanca || 0, precisa: 2 },
  },
]

export interface Classe { mestre?: string } // id do ofício de que você é aprendiz

export const emptyClasse = (): Classe => ({})
export const oficioById = (id: string | undefined) => OFICIOS.find(o => o.id === id)
export const oficioAtual = (c: Classe): Oficio | null => oficioById(c.mestre) || null

// Job Lv do ofício: 1 + ações distintas da skill do ofício / 3, até 5.
export const jobLv = (o: Oficio | null, skills: SkillLog) => (o ? Math.min(5, 1 + Math.floor((skills[o.skill]?.length || 0) / 3)) : 0)

// Técnica de ofício (o "job skill" do Ragnarok): no Job 3 o mestre ensina o truque da casa, e a skill do
// ofício ganha mais +1. Concretamente: Antiquário vê detalhes de nível 2 na bancada; Investigador ganha mais
// um exame; Restaurador deixa mais um passo pronto; Comerciante tira mais 15 % de quem vende.
export const JOB_TECNICA = 3
export const TECNICA: Record<string, string> = {
  antiquario: 'olho de antiquário: repara em detalhes que só um especialista vê',
  investigador: 'faro de arquivo: mais um exame em cada objeto',
  restaurador: 'mão de oficina: mais um passo do conserto já sai certo',
  comerciante: 'lábia de feira: quem vende aceita ainda menos',
}
// Bônus de skill que o ofício dá agora (soma aos níveis em skills.efetivos).
export function bonusClasse(c: Classe, skills: SkillLog = {}): Record<string, number> {
  const o = oficioAtual(c)
  return o ? { [o.skill]: jobLv(o, skills) >= JOB_TECNICA ? 2 : 1 } : {}
}

// Virar aprendiz: o teste do mestre precisa estar cumprido; trocar de mestre não tira nada.
export function virarAprendiz(c: Classe, oficio: string, p: Progresso): { ok: true; c: Classe } | { ok: false; motivo: string } {
  const o = oficioById(oficio)
  if (!o) return { ok: false, motivo: 'ofício desconhecido' }
  const tem = o.teste.conta(p)
  if (tem < o.teste.precisa) return { ok: false, motivo: `${o.mestre.nome} pede: ${o.teste.texto} (${tem}/${o.teste.precisa})` }
  return { ok: true, c: { ...c, mestre: o.id } }
}

// Saves do protótipo (modelo A ou C) viram "sem ofício"; quem já era aprendiz (B) continua.
export function cleanClasse(x: unknown): Classe {
  const v = x as { mestre?: string; modelo?: string } | null
  if (!v || typeof v !== 'object' || (v.modelo && v.modelo !== 'mestre')) return emptyClasse()
  const m = oficioById(v.mestre)?.id
  return m ? { mestre: m } : {}
}
