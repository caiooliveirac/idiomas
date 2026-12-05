// Adereços procedurais do palco. O estado vem exclusivamente da projeção do
// Run/Inventory/BondWorld; cada objeto tem o mesmo pick na versão Leve/Alta.
import * as T from 'three'
import { distance, heightAt, type Point, type RegionDef, type RegionProp } from '../../../lib/world/region'
import { FAIR_DOOR } from '../../../lib/world/story/sites'
import type { StageView } from '../../../lib/world/story/bridge'
import { enamel } from './buildings'
import { box, beam, face, geometry, model, shapes } from './paint'
import type { RegionVisual } from '../engine'

type Part = ReturnType<typeof model>['body']
type Entry = { root: T.Group; tick(at: Point, dt: number): void }
export type StoryViewSource = () => StageView
// A mesma roupa, modelo e pigmento em todas as paragens da rotina.
export const storyResidentLook = (id: string) => id === 'frau-sommer'
  ? { model: 'woman' as const, colors: { Shirt: '#e2d4aa', Pants: '#4f6b61', Skin: '#e0b48a', Hair: '#6e5b4a' } }
  : id === 'herr-brandt'
    ? { model: 'worker' as const, colors: { Shirt: '#8d694b', Pants: '#4b514a', Skin: '#dab296', Hair: '#726c5c' } }
    : id === 'nadia' ? { model: 'woman' as const, colors: { Shirt: '#536f76', Pants: '#d5b99b', Skin: '#b9825d', Hair: '#42392f' } }
      : id === 'ines' ? { model: 'woman' as const, colors: { Shirt: '#a86d62', Pants: '#566568', Skin: '#e6ba94', Hair: '#725039' } }
        : id === 'lucie' ? { model: 'woman' as const, colors: { Shirt: '#f2ddbd', Pants: '#9a7054', Skin: '#e0b48a', Hair: '#694e36' } }
          : null

function clock(parts: Part, x: number, y: number, z: number, r: number, color = '#b89150') {
  // Mostrador frontal (cilindros deitados no eixo z), ponteiros e índices.
  parts.push({ shape: shapes.round, at: [x,y,z], size: [r*.5,.08,r*.5], color, rotation: [Math.PI/2,0,0] })
  parts.push({ shape: shapes.round, at: [x,y,z+.045], size: [r*.42,.025,r*.42], color: '#f2dfb6', rotation: [Math.PI/2,0,0] })
  for (let i=0; i<12; i++) {
    const a = i*Math.PI/6
    box(parts, [x+Math.sin(a)*r*.35,y+Math.cos(a)*r*.35,z+.067], [.018,r*.11,.012], '#68533a', [0,0,-a])
  }
  beam(parts, [x,y,z+.079], [x-r*.12,y+r*.21,z+.079], .022,.015, '#302c29')
  beam(parts, [x,y,z+.079], [x+r*.27,y+r*.10,z+.079], .016,.015, '#302c29')
}

function plaque(root: T.Group, text: string, x: number, y: number, z: number, w: number, h: number, color = '#386358') {
  const mesh = enamel(text, w, h, color)
  mesh.position.set(x,y,z); root.add(mesh)
  return mesh
}

export function mountStoryProp(prop: RegionProp, region: RegionDef, material: T.Material, get: StoryViewSource, picks: RegionVisual['picks'][number][]): Entry {
  const root = new T.Group(), parts: Part = [], kind = prop.appearance.light.split('/').at(-1)
  const id = prop.id, exterior = region.kind !== 'interior'
  let variant: ((state: string, visible: boolean) => void) | undefined
  let animate: ((dt: number) => void) | undefined
  const mesh = (p: Part, to: T.Object3D = root) => { const m = new T.Mesh(geometry(p), material); to.add(m); return m }
  if (kind === 'notice') {
    const onWall = (prop.elevation || 0) > 0
    const w = id === 'cartaz-ausstellung' ? 1.12 : 1.06, h = id === 'cartaz-ausstellung' ? 1.14 : .76
    const y = onWall ? 0 : .98
    if (!onWall) {
      for (const side of [-1,1]) box(parts, [side*.42,.43,0], [.09,.86,.22], '#78553a')
    }
    if (!onWall) box(parts, [0,y,0], [w+.1,h+.1,.10], '#9b734b')
    let text = prop.sign
    if (id === 'cartaz-ausstellung') text = 'Alte Reparaturbücher\nLeseraum nur während\nMünstermarkt oder\nWeihnachtsmarkt\nKopien im Kasten'
    else if (id === 'mural-coro') text = 'Chorprobe\nam Donnerstag\nNeue Stimmen\nwillkommen!'
    else if (id === 'kreidetafel') text = 'Heute:\nApfelkuchen\nSolange er reicht!'
    else if (id === 'painel-partidas') text = 'Abfahrten\nGleis 1 · Freiburg Nord\nGleis 2 · Saint-Claire'
    else if (id === 'alto-falante-volta') text = 'Départs\nVoie 2 · Freiburg\nProchain train'
    else if (id === 'placa-sommer') text = 'Reparaturen\nBitte klingeln'
    else if (id === 'placa-brandt') text = 'Bücher und\nalte Dinge'
    plaque(root,text,0,y,.061,w,h, id === 'cartaz-ausstellung' || id === 'mural-coro' ? '#775538' : '#354f48')
  } else if (kind === 'paper') {
    box(parts,[0,.04,0],[.51,.045,.33],'#d9c38e',[0,-.18,0])
    for (let i=0;i<4;i++) box(parts,[.02,.067,(i-1.5)*.06],[.35,.005,.009],'#847153',[0,-.18,0])
    box(parts,[.18,.067,-.10],[.09,.007,.07],'#9b5648',[0,-.18,0])
    if (id === 'banco-parada') {
      // Alvo de retomada representa o banco, sem recolocar o papel já recolhido.
      parts.length = 0
      box(parts,[0,.02,0],[.35,.025,.25],'#9b764c')
    }
  } else if (kind === 'speaker') {
    box(parts,[0,.12,0],[.48,.36,.26],'#405450')
    for(let i=0;i<5;i++) box(parts,[0,.02+i*.05,.139],[.35,.015,.012],'#b5b4a0')
  } else if (kind === 'bell') {
    box(parts,[0,0,0],[.30,.42,.08],'#a17a44')
    box(parts,[0,.07,.06],[.17,.09,.025],'#dbc69d')
    parts.push({ shape: shapes.round, at:[0,-.10,.061],size:[.09,.055,.09],color:'#eed1a0', rotation:[Math.PI/2,0,0] })
    plaque(root,id==='campainha'?'Sommer':'Brandt',0,.07,.084,.18,.075,'#624d34')
  } else if (kind === 'letterbox') {
    box(parts,[0,.20,0],[.68,.52,.32],'#624e3b')
    box(parts,[0,.38,.17],[.56,.12,.03],'#2e3430')
    box(parts,[0,.04,.175],[.56,.28,.03],'#a48255')
    const envelope: Part = []
    box(envelope,[0,.43,.12],[.42,.26,.034],'#f3db9d',[.12,0,-.1])
    box(envelope,[.09,.44,.15],[.11,.08,.015],'#a75e49')
    const paper = mesh(envelope)
    const before = plaque(root,id==='consulta-47'?'Nr. 47\nKopien':region.lang === 'fr' ? prop.sign : 'Briefkasten',0,.12,.2,.55,.27)
    const after = plaque(root,'Nr. 47\nnachgesehen',0,.12,.201,.55,.27,'#66583d')
    after.visible = false
    variant = state => { paper.visible = state !== 'consultado'; before.visible = state !== 'consultado'; after.visible = state === 'consultado' }
  } else if (kind === 'wall-clocks') {
    for(let i=0;i<7;i++) {
      const x = (i-3)*1.05, y = 1.74+(i%2)*.35
      if (i%3===0) {
        box(parts,[x,y-.30,0],[.58,1.38,.16],'#73503d')
        box(parts,[x,y-.51,.095],[.38,.61,.05],'#4e4237')
        beam(parts,[x,y-.20,.133],[x,y-.75,.133],.035,.018,'#d1a351')
        clock(parts,x,y,.115,.51)
      } else clock(parts,x,y,.075,.76-i%2*.19,i%2?'#79543b':'#a4814e')
    }
  } else if (kind === 'showcase') {
    const display = id === 'vitrine-sommer'
    const w = display?1.28:.98, d = display?.18:.65
    // Gaveta aberta, marca circular de uso e armação da vitrine. O adereço
    // permanece mesmo quando a peça sai e a custódia passa à Bolsa.
    box(parts,[0,.045,0],[w,.09,d],'#815b3b')
    box(parts,[0,.099,0],[w-.09,.02,d-.08],'#5b5142')
    parts.push({ shape: shapes.round, at:[0,.112,0],size:[.21,.01,.21],color:'#a67e52' })
    for(const x of [-1,1]) box(parts,[x*(w/2-.035),.18,0],[.07,.26,d],'#a78354')
    if (!display) {
      box(parts,[0,.16,d/2-.035],[w,.18,.07],'#997048')
      box(parts,[0,.11,d/2+.01],[.14,.05,.04],'#c9a35c')
    }
    const watch = new T.Group(), watchParts: Part = []
    clock(watchParts,0,.40,.09,display?.48:.43)
    box(watchParts,[0,.67,.09],[.07,.10,.075],'#d6ad62')
    parts.push({ shape: shapes.round, at: [0,.112,0], size: [.21,.012,.21], color:'#9e7950' })
    mesh(watchParts,watch)
    const hand = new T.Mesh(new T.BoxGeometry(.012,.145,.015),new T.MeshBasicMaterial({ color:'#ac593e' }))
    const pivot = new T.Group(); pivot.position.set(0,.40,.18); hand.position.y=.07; pivot.add(hand); watch.add(pivot)
    const cover: Part = []
    cover.push({shape:shapes.round,at:[.39,.37,.065],size:[.20,.035,.20],color:'#b18a4e',rotation:[Math.PI/2,.23,0]})
    mesh(cover,watch)
    if (!display) watch.rotation.x = -.62
    root.add(watch)
    const photo: Part = []
    box(photo,[0,.41,.04],[.50,.65,.12],'#8e6843')
    box(photo,[0,.41,.112],[.40,.54,.028],'#e0c39b')
    // Retrato estilizado monocromático, não uma fotografia real inventada.
    photo.push({shape:shapes.ball,at:[0,.49,.141],size:[.16,.21,.032],color:'#826a55'})
    photo.push({shape:shapes.ball,at:[0,.30,.14],size:[.30,.21,.03],color:'#826a55'})
    const portrait = mesh(photo)
    const title = plaque(root,'Nr. 47',0,.15,display?.13:.34,.35,.13,'#644c31')
    const caption = display ? plaque(root,'Une minute encore',0,.16,.16,1.18,.15,'#395a51') : null
    const hanna = display ? plaque(root,'Hanna Sommer',0,.16,.16,1.10,.15,'#395a51') : null
    variant = (state, visible) => {
      watch.visible = display ? state === 'taschenuhr-47-andando' : visible
      portrait.visible = display && state === 'foto-hanna'
      title.visible = !display && visible
      if(caption) caption.visible = watch.visible
      if(hanna) hanna.visible = portrait.visible
    }
    animate = dt => { if(watch.visible) pivot.rotation.z -= dt*Math.PI/30 }
  } else if (kind === 'gare') {
    // Plataforma em pedra, cobertura metálica, banco, relógio e trilhos
    // cenográficos atrás do abrigo. Dimensões correspondem ao colisor.
    box(parts,[0,.11,0],[6.4,.22,2.8],'#b4a48b')
    box(parts,[0,.24,1.30],[6.4,.055,.16],'#e1ce9c')
    // Trecho de via em escala reduzida, visível nas duas extremidades.
    box(parts,[0,.035,-1.90],[9.4,.07,1.0],'#9e9a8d')
    for (let i=0;i<18;i++) box(parts,[(i-8.5)*.52,.082,-1.90],[.17,.08,.92],'#866849')
    for (const z of [-1.57,-2.23]) box(parts,[0,.145,z],[9.4,.065,.08],'#62686d')
    box(parts,[-3.7,.90,1.20],[.11,1.80,.12],'#576b6d')
    plaque(root,'Voie 2',-3.7,1.62,1.28,.78,.39,'#344f56')
    for (const x of [-2.6,0,2.6]) for(const z of [-.98,.80])
      box(parts,[x,1.47,z],[.12,2.65,.12],'#526868')
    for(const x of [-1.42,1.42]) {
      box(parts,[x,2.85,0],[2.9,.2,2.6],'#48666b',[0,0,x<0?.12:-.12])
      box(parts,[x,2.77,1.17],[2.9,.18,.09],'#a9a58f')
    }
    box(parts,[0,1.35,-.98],[5.3,1.87,.08],'#9dafa9')
    for(const x of [-1.8,1.8]) {
      box(parts,[x,.68,-.5],[1.45,.16,.60],'#926c46')
      box(parts,[x,1.08,-.76],[1.45,.68,.12],'#ad8558')
      for(const dx of [-.55,.55]) box(parts,[x+dx,.41,-.5],[.11,.42,.4],'#526868')
    }
    plaque(root,'Gare de Saint-Claire',0,2.58,1.25,4.9,.43,'#304d54')
    clock(parts,0,1.77,-.85,.74,'#526868')
  } else if (kind === 'album') {
    box(parts,[0,.045,0],[1.25,.09,.78],'#5c6d66')
    for(const side of [-1,1]) {
      box(parts,[side*.31,.11,0],[.59,.08,.73],'#e2cda5',[0,0,side*.06])
      for(const z of [-.18,.18]) {
        box(parts,[side*.31,.17,z],[.43,.018,.29],'#c19a6f')
        box(parts,[side*.31,.185,z],[.35,.013,.22],'#857865')
        box(parts,[side*.31,.195,z-.065],[.35,.012,.075],'#a8ab91')
      }
    }
    // A folha não desaparece: o verso conhecido recebe uma marca.
    const tag=plaque(root,'1987',.30,.21,.26,.25,.12,'#5d7265'); tag.rotation.x=-Math.PI/2
    variant = state => { tag.visible = state === 'verso-conhecido' }
  } else if (kind === 'photo') {
    box(parts,[0,.035,0],[.72,.07,.48],'#e5d0aa',[0,.12,0])
    box(parts,[0,.08,0],[.63,.022,.37],'#8f8b77',[0,.12,0])
    for(const x of [-.15,.12]) {
      parts.push({shape:shapes.ball,at:[x,.099,-.03],size:[.09,.02,.10],color:'#5c5449'})
      box(parts,[x,.099,.07],[.14,.018,.16],'#6c6053')
    }
    box(parts,[0,.10,.20],[.36,.014,.025],'#f4dfb6')
  } else if (kind === 'breads') {
    for(let i=0;i<5;i++) {
      const x=(i-2)*.34
      parts.push({shape:shapes.ball,at:[x,.12,0],size:[.27,.19,.65],color:i%2?'#c58a48':'#dba462',rotation:[0,.15*i,0]})
      for(const z of [-.16,0,.16]) box(parts,[x,.183,z],[.19,.017,.035],'#e8c283',[0,.32,0])
    }
  } else if (kind === 'cups') {
    for(const x of [-.22,.22]) {
      parts.push({shape:shapes.round,at:[x,.025,0],size:[.32,.04,.32],color:'#f0dfc1'})
      parts.push({shape:shapes.round,at:[x,.13,0],size:[.22,.24,.22],color:'#f3e7cd'})
      parts.push({shape:shapes.round,at:[x,.255,0],size:[.18,.015,.18],color:'#6d4d36'})
      box(parts,[x+.13,.14,0],[.10,.10,.06],'#e5d5b9')
    }
  } else if (kind === 'clock') {
    clock(parts,0,.28,.03,.48)
    box(parts,[0,.025,0],[.66,.05,.40],'#9c7951')
    box(parts,[0,.55,.03],[.08,.10,.08],'#bc955a')
    const pivot=new T.Group(), hand=new T.Mesh(new T.BoxGeometry(.012,.13,.012),new T.MeshBasicMaterial({color:'#a45139'}))
    pivot.position.set(0,.28,.124); hand.position.y=.065; pivot.add(hand); root.add(pivot)
    animate = dt => { pivot.rotation.z -= dt*Math.PI/30 }
  } else if (kind === 'chair') {
    parts.push({shape:shapes.round,at:[0,.13,0],size:[.22,.24,.22],color:'#e5d5b9'})
    parts.push({shape:shapes.round,at:[0,.255,0],size:[.18,.015,.18],color:'#69442e'})
    box(parts,[.14,.14,0],[.10,.10,.06],'#e5d5b9')
    parts.push({shape:shapes.round,at:[0,.025,0],size:[.32,.04,.32],color:'#d0c4ad'})
  } else if (kind === 'book') {
    box(parts,[0,.065,0],[1.24,.12,.83],'#84583d')
    for(const side of [-1,1]) {
      box(parts,[side*.31,.15,0],[.60,.12,.76],'#e8d8b5',[0,0,side*.07])
      for(let i=0;i<8;i++) box(parts,[side*.31,.224,(i-3.5)*.077],[.47,.008,.013],'#9d9077')
    }
    box(parts,[.42,.23,.21],[.12,.02,.30],'#af5142')
    const p=plaque(root,'Nr. 47',.35,.28,0,.38,.20,'#79533b');p.rotation.x=-Math.PI/2
  } else if (kind === 'boat') {
    face(parts,[[-.35,.02,-.20],[.35,.02,-.20],[.23,.16,0],[.23,.16,0],[.35,.02,.20],[-.35,.02,.20]],'#f3e5bd')
    face(parts,[[-.35,.02,-.20],[-.23,.16,0],[.23,.16,0],[-.35,.02,-.20],[.23,.16,0],[.35,.02,-.20]],'#c9b998')
    face(parts,[[-.35,.02,.20],[.35,.02,.20],[.23,.16,0],[-.35,.02,.20],[.23,.16,0],[-.23,.16,0]],'#f2e2c0')
    animate = dt => { root.rotation.y += dt*.05 }
  } else if (kind === 'notebook') {
    // Caderneta aberta de Hanna (1987) e lupa de bancada sobre a mesinha lateral.
    box(parts,[0,.025,0],[.72,.05,.52],'#5a4232')
    for (const side of [-1,1]) {
      box(parts,[side*.17,.062,0],[.32,.038,.46],'#efe0be',[0,0,side*.05])
      for (let i=0;i<4;i++) box(parts,[side*.17,.086,(i-1.5)*.08],[.23,.005,.01],'#89775d')
    }
    // Lupa de latão pousada ao lado do caderno.
    parts.push({ shape: shapes.round, at: [.50, .055, .06], size: [.24, .035, .24], color: '#c49d52' })
    parts.push({ shape: shapes.round, at: [.50, .068, .06], size: [.17, .022, .17], color: '#c7d9d4' })
    box(parts, [.60, .042, .22], [.05, .04, .24], '#785038', [0, .5, 0])
    const ribbon: Part = []
    box(ribbon, [.21, .092, .16], [.06, .012, .22], '#a8473c', [0, .14, 0])
    const mark = mesh(ribbon)
    mark.visible = false
    variant = state => { mark.visible = state === 'lido' }
  } else if (kind === 'advent') {
    // Ramo de pinheiro e etiqueta de Advento na fachada — só aparece no Weihnachtsmarkt.
    box(parts, [0, .14, .02], [.58, .12, .10], '#375943', [0, 0, .12])
    box(parts, [0, .20, .03], [.46, .10, .10], '#456d4e', [0, 0, -.14])
    box(parts, [0, -.06, .05], [.32, .38, .04], '#f0ddb1')
    box(parts, [0, .12, .055], [.08, .08, .05], '#a8463a')
    const glow: Part = []
    box(glow, [0, -.06, .08], [.22, .26, .02], '#d9a44a')
    const seal = mesh(glow)
    seal.visible = false
    variant = state => { seal.visible = state === 'descoberto' }
  } else if (kind === 'cat') {
    parts.push({shape:shapes.ball,at:[0,.11,0],size:[.52,.19,.27],color:'#c4a278'})
    parts.push({shape:shapes.ball,at:[.21,.14,.01],size:[.21,.18,.21],color:'#dbbe8a'})
    for(const z of [-.07,.07]) parts.push({shape:shapes.cone,at:[.24,.25,z],size:[.08,.10,.08],color:'#a67f57'})
    box(parts,[-.18,.07,.14],[.31,.07,.08],'#bb9464',[0,.3,0])
  }
  if(parts.length) mesh(parts)
  root.position.set(prop.at.x,heightAt(region,prop.at)+(prop.elevation||0),prop.at.z)
  root.rotation.y=prop.yaw||0
  if(prop.access) picks.push(prop.station ? {kind:'station',id:prop.station,object:root} : {kind:'prop',id,object:root})
  return {root,tick(at,dt) {
    const view=get()
    const visible=view.visible(region.id,id,'prop')
    root.visible=(kind==='showcase'||visible) && (!exterior||distance(at,prop.at)< (kind==='gare' ? 28 : kind==='paper'||kind==='boat'||kind==='cat' ? 10 : 12.5))
    variant?.(view.prop(region.id,id),visible)
    if(root.visible) animate?.(dt)
  }}
}

export function mountFairDoor(region: RegionDef, material: T.Material, get: StoryViewSource, picks: RegionVisual['picks'][number][]): Entry | null {
  const exit = region.exits.find(e => e.id === FAIR_DOOR)
  const lot = region.lots.find(l => l.id === exit?.lotId)
  if(!exit||!lot)return null
  const root=new T.Group(), z=lot.bounds.depth/2+.36
  // A fachada de D-106 é sólida: um vão escuro em relevo representa o
  // portal para a sala carregada por streaming; a folha gira para fora.
  const recess:Part=[]
  box(recess,[0,1.16,z],[1.37,2.25,.10],'#302f2a')
  box(recess,[0,.10,z+.09],[1.32,.14,.23],'#d1b68d')
  root.add(new T.Mesh(geometry(recess),material))
  const leaf=new T.Group(), parts:Part=[]
  box(parts,[.64,1.14,0],[1.28,2.14,.12],'#694b35')
  for(let i=0;i<3;i++) box(parts,[.23+i*.41,1.15,.063],[.35,1.89,.03],'#97724a')
  box(parts,[1.11,.98,.12],[.11,.13,.09],'#d6af63')
  leaf.add(new T.Mesh(geometry(parts),material))
  leaf.position.set(-.64,0,z+.12);root.add(leaf)
  const closed=plaque(root,'GESCHLOSSEN\nNur während der Märkte\nKopien im Kasten',0,1.66,z+.22,1.04,.78,'#854d38')
  const open=plaque(root,'GEÖFFNET\nBitte Bücher\nhier lassen',0,2.20,z+.14,1.04,.55,'#396851')
  const {center,yaw}=lot.bounds
  root.position.set(center.x,heightAt(region,center),center.z);root.rotation.y=yaw
  picks.push({kind:'door',id:FAIR_DOOR,object:root})
  return {root,tick(at) {
    root.visible=distance(at,exit.at)<25
    const opened=get().open
    leaf.rotation.y=opened?-Math.PI*.49:0
    open.visible=opened;closed.visible=!opened
  }}
}
