import { describe, it, expect } from 'vitest'
import { CASOS } from './bancadaCasos'
import { casosDoDia, confianca, comprar, comprarFerramenta, decidir, dispensar, emptyBancada, estados, examesMax, examinar, faixaDe, itemDe, precoCompra, precoVenda, restam, taxa, traduzir, vender, visivel, BONUS_FAIXA, CONFIANCA_FIEL, TAXA, TAXA_FIEL, type Bancada } from './bancada'
import { efetivos, nivel } from './skills'
import { WORLD_CATALOG } from './stories'
import { count, emptyInventory, type Inventory } from './items'

const cat = WORLD_CATALOG
const caso = (id: string) => CASOS.find(c => c.id === id)!
const comEuro = (n: number): Inventory => ({ items: { euro: n }, ops: [] })

describe('conteúdo da bancada', () => {
  it('todo caso tem a fala do dono, ao menos 3 exames, um detalhe de Avaliação e itens no catálogo', () => {
    for (const c of CASOS) {
      expect(c.indicios.filter(i => i.dono), c.id).toHaveLength(1)
      expect(c.indicios.filter(i => !i.dono && !i.percebe).length, c.id).toBeGreaterThanOrEqual(3)
      expect(c.indicios.some(i => i.percebe), c.id).toBe(true)
      if (c.tipo === 'venda') { expect(c.pede, c.id).toBeGreaterThan(0); expect(cat.get(itemDe(c)), c.id).toBeDefined() }
    }
    expect(new Set(CASOS.map(c => c.id)).size).toBe(CASOS.length)
    // há original e reprodução, parecer e venda, e as três faixas de valor
    expect(new Set(CASOS.map(c => c.verdade.autentico)).size).toBe(2)
    expect(new Set(CASOS.map(c => c.tipo)).size).toBe(2)
    expect(new Set(CASOS.map(c => faixaDe(c.verdade.valor)))).toEqual(new Set([0, 1, 2]))
  })
})

describe('o que cada skill muda (direção §13: testar o efeito)', () => {
  const c = caso('gemaelde')

  it('Avaliação: sem ela, o detalhe nem aparece; com ela, aparece de graça, sem gastar exame', () => {
    const sem = estados(c, undefined, {}).filter(visivel)
    expect(sem.some(e => e.ind.percebe)).toBe(false)
    const com = estados(c, undefined, { avaliacao: 1 }).filter(visivel)
    expect(com.find(e => e.ind.id === 'glanz')?.estado).toBe('percebido')
    expect(restam(c, undefined, { avaliacao: 1 })).toBe(restam(c, undefined, {}))
    // detalhe de nível 2 continua escondido com Avaliação 1
    expect(estados(caso('postkarte'), undefined, { avaliacao: 1 }).filter(visivel).some(e => e.ind.id === 'druck')).toBe(false)
  })

  it('Investigação: um exame a mais por nível; sem exames, não examina', () => {
    expect(examesMax({})).toBe(2)
    expect(examesMax({ investigacao: 1 })).toBe(3)
    let b: Bancada = emptyBancada(), s = {}
    for (const id of ['signatur', 'etikett']) { const r = examinar(b, s, c, id, {}, emptyInventory()); if (r.ok === false) throw new Error(r.motivo); b = r.b; s = r.skills }
    expect(examinar(b, s, c, 'rahmen', {}, emptyInventory()).ok).toBe(false)
    expect(examinar(b, s, c, 'rahmen', { investigacao: 1 }, emptyInventory()).ok).toBe(true)
  })

  it('Barganha: o dono aceita menos (nunca menos da metade); Avaliação e Barganha fazem o Brandt pagar mais', () => {
    expect(precoCompra(c, {})).toBe(90)
    expect(precoCompra(c, { barganha: 1 })).toBeLessThan(90)
    expect(precoCompra(c, { barganha: 9 })).toBe(45)
    const u = caso('taschenuhr')
    expect(precoVenda(u, { avaliacao: 2 })).toBeGreaterThan(precoVenda(u, {}))
    expect(precoVenda(u, { barganha: 1 })).toBeGreaterThan(precoVenda(u, {}))
  })

  it('equipamento: a lupa soma à Avaliação enquanto está na bolsa', () => {
    expect(efetivos({}, {}).avaliacao).toBe(0)
    expect(efetivos({}, { 'sk-lupe': 1 }).avaliacao).toBe(1)
    const r = comprarFerramenta(comEuro(20), cat, 'sk-lupe')
    expect(r.ok && count(r.inv, 'sk-lupe')).toBe(1)
    expect(r.ok && count(r.inv, 'euro')).toBe(5)
    expect(comprarFerramenta(comEuro(3), cat, 'sk-lupe').ok).toBe(false)
  })
})

describe('jogar a bancada', () => {
  it('parecer certo paga a taxa e o bônus da faixa; errado não paga; nada paga duas vezes', () => {
    const c = caso('bierkrug')
    let b = emptyBancada()
    const r1 = examinar(b, {}, c, 'boden', {}, emptyInventory())
    if (r1.ok === false) throw new Error(r1.motivo)
    const r = decidir(r1.b, r1.skills, emptyInventory(), cat, c, { autentico: false, faixa: 0 }, '2026-12-05')
    if (r.ok === false) throw new Error(r.motivo)
    expect(count(r.inv, 'euro')).toBe(TAXA + BONUS_FAIXA)
    expect(r.b.feitos.bierkrug.acertou).toBe(true)
    expect(decidir(r.b, r.skills, r.inv, cat, c, { autentico: false, faixa: 0 }, '2026-12-05').ok).toBe(false)
    b = emptyBancada()
    const w = decidir(b, {}, emptyInventory(), cat, c, { autentico: true, faixa: 2 }, '2026-12-05')
    expect(w.ok && count(w.inv, 'euro')).toBe(0)
  })

  it('clientes fiéis: depois de 3 pareceres certos, a taxa sobe', () => {
    const b: Bancada = { abertos: {}, feitos: Object.fromEntries(['a', 'b', 'c'].map(k => [k, { dia: 'x', acertou: true, faixa: false, comprou: false }])) }
    expect(CONFIANCA_FIEL).toBe(3)
    expect(taxa(emptyBancada())).toBe(TAXA)
    expect(taxa(b)).toBe(TAXA_FIEL)
  })

  it('comprar original barato e revender dá lucro; comprar falso dá prejuízo; dispensar não custa', () => {
    const u = caso('taschenuhr')
    const d = decidir(emptyBancada(), {}, comEuro(50), cat, u, { autentico: true, faixa: 2 }, 'd')
    if (d.ok === false) throw new Error(d.motivo)
    expect(count(d.inv, 'euro')).toBe(50) // na venda, o veredito é seu: não paga taxa
    const k = comprar(d.b, d.skills, d.inv, cat, u, { barganha: 1 }, 'd')
    if (k.ok === false) throw new Error(k.motivo)
    expect(count(k.inv, itemDe(u))).toBe(1)
    expect(k.msg).toContain('original')
    expect(nivel(k.skills, 'barganha')).toBe(0) // uma ação só ainda não sobe nível
    expect(k.skills.barganha).toHaveLength(1)
    const v = vender(k.skills, k.inv, cat, u, { avaliacao: 1 })
    if (v.ok === false) throw new Error(v.motivo)
    expect(count(v.inv, 'euro')).toBeGreaterThan(50)

    const g = caso('gemaelde')
    const d2 = decidir(emptyBancada(), {}, comEuro(100), cat, g, { autentico: true, faixa: 2 }, 'd')
    if (d2.ok === false) throw new Error(d2.motivo)
    const k2 = comprar(d2.b, d2.skills, d2.inv, cat, g, {}, 'd')
    if (k2.ok === false) throw new Error(k2.motivo)
    const v2 = vender(k2.skills, k2.inv, cat, g, {})
    expect(v2.ok && count(v2.inv, 'euro')).toBeLessThan(100)
    expect(k2.b.feitos.gemaelde.acertou).toBe(false)

    const p = dispensar(d2.b, g, 'd')
    expect(p.feitos.gemaelde.comprou).toBe(false)
    expect(comprar(p, {}, d2.inv, cat, g, {}, 'd').ok).toBe(false)
  })

  it('sem dinheiro não compra, e ninguém fica preso: dá para dispensar', () => {
    const g = caso('gemaelde')
    const d = decidir(emptyBancada(), {}, comEuro(3), cat, g, { autentico: false, faixa: 0 }, 'd')
    if (d.ok === false) throw new Error(d.motivo)
    expect(comprar(d.b, d.skills, d.inv, cat, g, {}, 'd').ok).toBe(false)
    expect(dispensar(d.b, g, 'd').feitos.gemaelde).toBeDefined()
  })

  it('skills sobem por ações distintas: repetir o mesmo exame não conta', () => {
    const c = caso('loeffel')
    let b = emptyBancada(), s = {}
    for (const id of ['punze', 'punze', 'gravur']) { const r = examinar(b, s, c, id, { investigacao: 3 }, emptyInventory()); if (r.ok === false) throw new Error(r.motivo); b = r.b; s = r.skills }
    expect((s as Record<string, string[]>).investigacao).toHaveLength(2)
    expect(b.abertos.loeffel.examinados).toEqual(['punze', 'gravur'])
    // traduzir não gasta exame
    expect(traduzir(b, c, 'punze').abertos.loeffel.traduzidos).toEqual(['punze'])
  })

  it('a bancada inteira leva as skills até o nível 2 ou 3, sem moer o mesmo objeto', () => {
    let b = emptyBancada(), s = {}, inv = comEuro(500)
    for (const c of CASOS) {
      for (const ind of c.indicios.filter(i => !i.dono && !i.percebe)) { const r = examinar(b, s, c, ind.id, { investigacao: 9 }, inv); if (r.ok === false) throw new Error(r.motivo); b = r.b; s = r.skills }
      const d = decidir(b, s, inv, cat, c, { autentico: c.verdade.autentico, faixa: faixaDe(c.verdade.valor) }, 'd')
      if (d.ok === false) throw new Error(d.motivo)
      b = d.b; s = d.skills; inv = d.inv
      if (c.tipo === 'venda') { const k = comprar(b, s, inv, cat, c, { barganha: 1 }, 'd'); if (k.ok === false) throw new Error(k.motivo); b = k.b; s = k.skills; inv = k.inv }
    }
    expect(nivel(s, 'avaliacao')).toBeGreaterThanOrEqual(2)
    expect(nivel(s, 'investigacao')).toBe(3)
    expect(nivel(s, 'barganha')).toBeGreaterThanOrEqual(1)
  })

  it('dois objetos por dia, pela data; os novos antes dos já resolvidos', () => {
    const a = casosDoDia(CASOS, '2026-12-05', emptyBancada())
    expect(a).toHaveLength(2)
    expect(casosDoDia(CASOS, '2026-12-05', emptyBancada())).toEqual(a)
    const b: Bancada = { abertos: {}, feitos: Object.fromEntries(a.map(c => [c.id, { dia: '2026-12-05', acertou: true, faixa: true, comprou: false }])) }
    // no mesmo dia, os resolvidos continuam na mesa (para ver o resultado)
    expect(casosDoDia(CASOS, '2026-12-05', b).map(c => c.id)).toEqual(a.map(c => c.id))
    // no dia seguinte, chegam objetos novos
    const amanha = casosDoDia(CASOS, '2026-12-06', b)
    expect(amanha.some(c => a.includes(c))).toBe(false)
  })
})

describe('classes: aprendiz de um mestre (RPG-20, escolha do Caio em 05/12)', () => {
  it('só vira aprendiz cumprindo o teste; o ofício soma +1; trocar de mestre não tira skill', async () => {
    const { virarAprendiz, bonusClasse, jobLv, oficioById, cleanClasse } = await import('./classes')
    expect(virarAprendiz({}, 'antiquario', { skills: {}, pareceresCertos: 2 }).ok).toBe(false)
    const r = virarAprendiz({}, 'antiquario', { skills: {}, pareceresCertos: 3 })
    if (r.ok === false) throw new Error(r.motivo)
    expect(bonusClasse(r.c)).toEqual({ avaliacao: 1 })
    expect(efetivos({ avaliacao: ['a', 'b'] }, {}, bonusClasse(r.c)).avaliacao).toBe(2)
    expect(jobLv(oficioById('antiquario')!, { avaliacao: ['a', 'b', 'c', 'd', 'e', 'f'] })).toBe(3)
    // Restaurador: só consertos completos sem deslize contam (ouvir instruções ou montar o cuco, não)
    expect(virarAprendiz(r.c, 'restaurador', { skills: { fabricacao: ['feira-relogio:sommer-anleitung', 'feira-relogio:einbauen-alt'] }, pareceresCertos: 3 }).ok).toBe(false)
    const r2 = virarAprendiz(r.c, 'restaurador', { skills: { fabricacao: ['oficina:wecker:montagem', 'oficina:radio:montagem'] }, pareceresCertos: 3 })
    expect(r2.ok && r2.c.mestre).toBe('restaurador')
    // saves do protótipo: A e C viram sem ofício, B continua
    expect(cleanClasse({ modelo: 'origem', origem: 'comerciante' })).toEqual({})
    expect(cleanClasse({ modelo: 'mestre', mestre: 'antiquario' })).toEqual({ mestre: 'antiquario' })
  })

  it('técnica no Job 3 dá +1 a mais; Comerciante pede 2 turnos na banca da Frau Yilmaz', async () => {
    const { virarAprendiz, bonusClasse, JOB_TECNICA } = await import('./classes')
    const c = { mestre: 'antiquario' }
    const seis = { avaliacao: ['a', 'b', 'c', 'd', 'e', 'f'] }
    expect(JOB_TECNICA).toBe(3)
    expect(bonusClasse(c, { avaliacao: ['a'] })).toEqual({ avaliacao: 1 })
    expect(bonusClasse(c, seis)).toEqual({ avaliacao: 2 })
    expect(virarAprendiz({}, 'comerciante', { skills: {}, pareceresCertos: 0, turnosBanca: 1 }).ok).toBe(false)
    expect(virarAprendiz({}, 'comerciante', { skills: {}, pareceresCertos: 0 }).ok).toBe(false)
    const r = virarAprendiz({}, 'comerciante', { skills: {}, pareceresCertos: 0, turnosBanca: 2 })
    expect(r.ok && r.c.mestre).toBe('comerciante')
  })
})

describe('a bancada não acaba (revisão do PR #253)', () => {
  it('quando todos os objetos foram resolvidos, começa uma rodada nova no dia seguinte, com taxa nova e sem subir skill de novo', async () => {
    const { renovar } = await import('./bancada')
    let b = emptyBancada(), s = {}, inv = comEuro(500)
    for (const c of CASOS) {
      const d = decidir(b, s, inv, cat, c, { autentico: c.verdade.autentico, faixa: faixaDe(c.verdade.valor) }, 'd1')
      if (d.ok === false) throw new Error(d.motivo)
      b = c.tipo === 'venda' ? dispensar(d.b, c, 'd1') : d.b; s = d.skills; inv = d.inv
    }
    expect(renovar(CASOS, b, 'd1')).toBe(b) // no mesmo dia, a mesa fica
    const b2 = renovar(CASOS, b, 'd2')
    expect(b2.rodada).toBe(1)
    expect(confianca(b2)).toBe(CASOS.length)
    expect(casosDoDia(CASOS, 'd2', b2)).toHaveLength(2)
    const c = caso('bierkrug')
    const e0 = count(inv, 'euro')
    const d = decidir(b2, s, inv, cat, c, { autentico: false, faixa: 0 }, 'd2')
    if (d.ok === false) throw new Error(d.motivo)
    expect(count(d.inv, 'euro')).toBe(e0 + TAXA_FIEL + BONUS_FAIXA)
    expect(d.skills).toBe(s)
  })

  it('o objeto guardado se vende depois, quantas vezes for comprado de novo', () => {
    const u = caso('taschenuhr')
    const d = decidir(emptyBancada(), {}, comEuro(100), cat, u, { autentico: true, faixa: 2 }, 'd')
    if (d.ok === false) throw new Error(d.motivo)
    const k = comprar(d.b, d.skills, d.inv, cat, u, {}, 'd')
    if (k.ok === false) throw new Error(k.motivo)
    expect(comprar(k.b, k.skills, k.inv, cat, u, {}, 'd').ok).toBe(false)
    const v1 = vender(k.skills, k.inv, cat, u, {})
    if (v1.ok === false) throw new Error(v1.motivo)
    // comprou de novo numa rodada futura: a segunda venda também paga
    const inv2: Inventory = { items: { ...v1.inv.items, [itemDe(u)]: 1 }, ops: v1.inv.ops }
    const v2 = vender(v1.skills, inv2, cat, u, {})
    expect(v2.ok && count(v2.inv, 'euro')).toBe(count(v1.inv, 'euro') + precoVenda(u, {}))
  })
})
