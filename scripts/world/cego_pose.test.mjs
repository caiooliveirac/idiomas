import { describe, expect, it, vi } from 'vitest'
import { applyRigPose } from './cego_pose.mjs'

const LOOP_ONCE = 2200
const LOOP_REPEAT = 2201

function fakeAction(name, duration, loop = LOOP_REPEAT) {
  const state = {
    name, loop, playing: false, stopped: 0, enabled: false, paused: true, timeScale: 1, weight: 0, time: 0,
    getClip: () => ({ name, duration }),
    stop() { this.playing = false; this.stopped++ },
    stopFading() {},
    stopWarping() {},
    play() { this.playing = true },
    setEffectiveTimeScale(v) { this.timeScale = v },
    setEffectiveWeight(v) { this.weight = v },
  }
  return state
}

describe('applyRigPose (captura cega #141)', () => {
  it('mantém wave ativo quando cheer aponta para a mesma instância de AnimationAction', () => {
    const idle = fakeAction('Idle', 2.54)
    const roll = fakeAction('Roll', 1.51, LOOP_ONCE)
    const wave = fakeAction('Wave', 2.54, LOOP_ONCE)
    const interact = fakeAction('Interact', 2.04, LOOP_ONCE)
    const mixer = { update: vi.fn() }
    // Mesma ordem de Object.entries(rig.actions) criada em src/views/world3d/build.ts: cheer vem depois de wave.
    const rig = { mixer, actions: { idle, roll, wave, interact, cheer: wave } }

    applyRigPose(rig, { wave: { t: 1.2, w: 1 } }, LOOP_ONCE)

    expect(wave.playing).toBe(true)
    expect(wave.stopped).toBe(0)
    expect(wave.weight).toBe(1)
    expect(wave.time).toBe(1.2)
    expect(idle.playing).toBe(false)
    expect(roll.playing).toBe(false)
    expect(interact.playing).toBe(false)
    expect(mixer.update).toHaveBeenCalledWith(0)
  })

  it('preserva transição entre roll e wave e limita o tempo de clipes LoopOnce', () => {
    const roll = fakeAction('Roll', 1.51, LOOP_ONCE)
    const wave = fakeAction('Wave', 2.54, LOOP_ONCE)
    const rig = { mixer: { update: vi.fn() }, actions: { roll, wave, cheer: wave } }

    applyRigPose(rig, { roll: { t: 1.7, w: 0.4 }, wave: { t: 0.15, w: 0.6 } }, LOOP_ONCE)

    expect(roll.playing).toBe(true)
    expect(roll.weight).toBe(0.4)
    expect(roll.time).toBeCloseTo(1.509, 3)
    expect(wave.playing).toBe(true)
    expect(wave.weight).toBe(0.6)
    expect(wave.time).toBe(0.15)
  })

  it('para o clipe compartilhado quando a pose não inclui nem wave nem cheer', () => {
    const idle = fakeAction('Idle', 2.54)
    const wave = fakeAction('Wave', 2.54, LOOP_ONCE)
    wave.play()
    const rig = { mixer: { update: vi.fn() }, actions: { idle, wave, cheer: wave } }

    applyRigPose(rig, { idle: { t: 3.0, w: 1 } }, LOOP_ONCE)

    expect(idle.playing).toBe(true)
    expect(idle.time).toBeCloseTo(3.0 % 2.54, 5)
    expect(wave.playing).toBe(false)
    expect(wave.stopped).toBe(1)
  })
})
