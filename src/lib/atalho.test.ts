import { expect, it } from 'vitest'
import { lerAtalho, resolverAtalho, urlSemAtalho } from './atalho'

it('lê só os atalhos conhecidos', () => {
  expect(lerAtalho('?aba=estudar')).toBe('estudar')
  expect(lerAtalho('?sw=0&aba=campanha')).toBe('campanha')
  expect(lerAtalho('?aba=mundo')).toBe('mundo')
  for (const q of ['', '?aba=', '?aba=treinar', '?aba=cards', '?aba=ESTUDAR', '?outra=estudar']) expect(lerAtalho(q)).toBeNull()
})

it('Estudar agora abre os cards com fila e o Hoje sem fila', () => {
  expect(resolverAtalho('estudar', { naFila: 3 })).toEqual({ aba: 'cards' })
  expect(resolverAtalho('estudar', { naFila: 0 })).toEqual({ aba: 'hoje' })
})

it('Campanha mantém a vista guardada e Mundo pede o 3D', () => {
  expect(resolverAtalho('campanha', { naFila: 9 })).toEqual({ aba: 'campanha' })
  expect(resolverAtalho('mundo', { naFila: 9 })).toEqual({ aba: 'campanha', vista: '3d' })
})

it('troca a URL por #aba sem repetir o atalho e sem perder os outros parâmetros', () => {
  expect(urlSemAtalho('https://idiomas.example/?aba=estudar', 'cards')).toBe('/#cards')
  expect(urlSemAtalho('https://idiomas.example/?aba=mundo#hoje', 'campanha')).toBe('/#campanha')
  expect(urlSemAtalho('http://localhost:3160/?sw=0&aba=campanha', 'campanha')).toBe('/?sw=0#campanha')
})
