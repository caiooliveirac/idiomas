import { expect, it } from 'vitest'
import { canRegisterPwa } from './pwa'

const site = {
  dev: false, artifact: false, kit: false, topLevel: true,
  secure: true, url: new URL('https://idiomas.example'), serviceWorker: true,
}

it('permite o site seguro e o servidor local do build', () => {
  expect(canRegisterPwa(site)).toBe(true)
  for (const host of ['localhost', '127.0.0.1']) {
    expect(canRegisterPwa({ ...site, url: new URL(`http://${host}:3160`) })).toBe(true)
  }
})

it.each([
  { artifact: true }, { kit: true }, { topLevel: false }, { secure: false },
  { dev: true }, { serviceWorker: false }, { url: new URL('http://idiomas.example') },
  { url: new URL('file:///dist/artifact.html') }, { url: new URL('https://idiomas.example/?sw=0') },
])('bloqueia o registro com %j', change => {
  expect(canRegisterPwa({ ...site, ...change })).toBe(false)
})
