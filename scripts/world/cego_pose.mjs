/**
 * Aplica uma pose instantânea ao mixer de um rig sem parar ações compartilhadas por aliases
 * (ex.: build.ts associa `wave` e `cheer` à mesma instância de AnimationAction quando o GLB
 * só tem o clipe `Wave`).
 */
export function applyRigPose(rig, pose, loopOnce) {
  const active = new Set()
  for (const name of Object.keys(pose)) {
    const action = rig.actions[name]
    if (action) active.add(action)
  }
  for (const action of new Set(Object.values(rig.actions))) {
    if (!active.has(action)) action.stop()
  }
  for (const [name, p] of Object.entries(pose)) {
    const action = rig.actions[name]
    if (!action) continue
    action.stopFading(); action.stopWarping()
    action.enabled = true; action.paused = false
    action.play()
    action.setEffectiveTimeScale(1)
    action.setEffectiveWeight(p.w)
    const duration = action.getClip().duration
    action.time = action.loop === loopOnce ? Math.min(p.t, duration - 1e-3) : p.t % duration
  }
  rig.mixer.update(0)
}
