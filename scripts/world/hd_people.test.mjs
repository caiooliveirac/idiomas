import { describe, expect, it } from 'vitest'
import { chmodSync, existsSync, mkdtempSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addonDirForBlender, blenderEnv } from './hd_people.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REAL_42 = join(HERE, '../../public/world/hd/.tmp/blender/blender-4.2.9-linux-x64/blender')

function fakeBlender(root, version) {
  const binDir = join(root, 'bin')
  mkdirSync(binDir, { recursive: true })
  const bin = join(binDir, 'blender')
  writeFileSync(bin, `#!/bin/sh\nprintf '%s\\n' 'Blender ${version}'\n`)
  chmodSync(bin, 0o755)
  return { binDir, bin }
}

describe('pasta de extensões do MPFB', () => {
  it('usa a versão do executável, não a pasta fixa 4.2', () => {
    const root = mkdtempSync(join(tmpdir(), 'hd-people-'))
    const home = join(root, 'home')
    const cases = [
      ['4.2.9 LTS', '4.2'],
      ['4.3.2', '4.3'],
      ['4.5.3 LTS', '4.5'],
      ['5.0.1', '5.0'],
    ]
    for (const [version, tag] of cases) {
      const { bin } = fakeBlender(join(root, tag), version)
      expect(addonDirForBlender(home, bin)).toBe(join(home, '.config', 'blender', tag, 'extensions', 'user_default'))
    }
  })

  it('acha o blender do PATH, como blenderBin faz quando o sistema é 4.3 ou mais novo', () => {
    const root = mkdtempSync(join(tmpdir(), 'hd-people-'))
    const { binDir } = fakeBlender(root, '4.5.0')
    const home = join(root, 'home')
    expect(addonDirForBlender(home, 'blender', binDir)).toBe(join(home, '.config/blender/4.5/extensions/user_default'))
  })

  it('com pasta portable ao lado do binário, o addon não vai para o config versionado', () => {
    const root = mkdtempSync(join(tmpdir(), 'hd-people-'))
    const { binDir, bin } = fakeBlender(root, '4.5.3 LTS')
    mkdirSync(join(binDir, 'portable'))
    expect(addonDirForBlender(join(root, 'home'), bin)).toBe(join(realpathSync(binDir), 'portable/extensions/user_default'))
  })

  it('recusa Blender anterior ao 4.2', () => {
    const root = mkdtempSync(join(tmpdir(), 'hd-people-'))
    const { bin } = fakeBlender(root, '4.0.2')
    expect(() => addonDirForBlender(join(root, 'home'), bin)).toThrow(/4\.2/)
  })

  it('isola o HOME das variáveis que desviam o config', () => {
    const env = blenderEnv('/tmp/isolado', {
      HOME: '/real',
      PATH: '/usr/bin',
      KEEP: 'sim',
      XDG_CONFIG_HOME: '/real/.config',
      BLENDER_USER_RESOURCES: '/res',
      BLENDER_USER_CONFIG: '/cfg',
      BLENDER_USER_SCRIPTS: '/scr',
      BLENDER_USER_EXTENSIONS: '/ext',
      BLENDER_USER_DATAFILES: '/data',
    })
    expect(env.HOME).toBe('/tmp/isolado')
    expect(env.PATH).toBe('/usr/bin')
    expect(env.KEEP).toBe('sim')
    expect(env.XDG_CONFIG_HOME).toBeUndefined()
    expect(env.BLENDER_USER_RESOURCES).toBeUndefined()
    expect(env.BLENDER_USER_CONFIG).toBeUndefined()
    expect(env.BLENDER_USER_SCRIPTS).toBeUndefined()
    expect(env.BLENDER_USER_EXTENSIONS).toBeUndefined()
    expect(env.BLENDER_USER_DATAFILES).toBeUndefined()
  })

  it.skipIf(!existsSync(REAL_42))('lê 4.2 no banner real do Blender 4.2.9 LTS', () => {
    const home = '/tmp/hd-people-real'
    expect(addonDirForBlender(home, REAL_42)).toBe(join(home, '.config/blender/4.2/extensions/user_default'))
  })
})
