import assert from 'node:assert/strict'
import { mkdtemp, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const output = process.env.QA_DIR || (await mkdtemp(join(tmpdir(), 'meghnara-')))
await mkdir(output, { recursive: true })
console.log('Screenshots', output)
const errors = []
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
await server.listen()
const url = server.resolvedUrls.local[0]
const desktop = { width: 1024, height: 640 }
const page = await browser.newPage({ viewport: desktop })
page.setDefaultTimeout(90000)
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(e.stack))
page.on('requestfailed', (r) => errors.push(r.url()))
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url())
})

// Advance gameplay at fixed intervals. Render the actual WebGL loop on demand so
// software rendering speed doesn't determine the outcome of combat tests.
await page.addInitScript(() => {
  const run = requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (fn) => {
    if (fn.name !== 'loop') return run(fn)
    window.frame = () =>
      new Promise((resolve) =>
        run((now) => {
          fn(now)
          run(() => resolve())
        }),
      )
    return 0
  }
})
await page.route('**/src/main.ts*', async (route) => {
  const response = await route.fetch()
  await route.fulfill({
    response,
    body:
      (await response.text()) +
      `
 import {ground, getTerrainHeight as H} from '/src/world/terrain.ts'
 import {barriers} from '/src/utils/collision.ts'
 Object.assign(window,{g:game,p:game.player.p,a:game.player,boss:game.boss,ground,H,rain,prefs,barriers,
   dusk:scene.children.find(o=>o.material?.uniforms?.dusk).material.uniforms.dusk,
   skyStep:(n=1)=>{while(n-->0)skyTick(t+=.05,camera,false,.05,game.elapsed,game.awake&&game.boss.enraged,prefs.rain)},
   step:(n=1)=>{while(n-->0)game.update(.025,t+=.025)}
 })
 `,
  })
})
async function setup() {
  await page.waitForFunction(() => window.g && window.frame)
  await page.evaluate(() => {
    const down = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code }))
    const up = (code) => window.dispatchEvent(new KeyboardEvent('keyup', { code }))
    const go = (x, z) => {
      p.copy(ground(x, z, 0.078))
      a.grounded = true
      step(4)
    }
    const press = (code, n = 1) => {
      down(code)
      step(n)
      up(code)
    }
    const el = (id) => document.getElementById(id)
    const click = (id) => el(id).click()
    const check = (ok, msg) => {
      if (!ok) throw new Error(msg)
    }
    Object.assign(window, { go, press, down, up, el, click, check })
  })
}
const run = (fn, arg) => page.evaluate(fn, arg)
const shot = async (name) => {
  await run(async () => {
    await document.fonts.ready
    await window.frame()
  })
  await page.screenshot({ path: join(output, name + '.jpg'), quality: 93 })
  console.log('Captured', name)
}
async function scenarios() {
  await shot('01-title')
  await page.click('#lang')
  await shot('02-bangla-title')
  await run(() => {
    check(document.title.includes('মেঘনারা') && el('play').innerText.includes('খেলুন'), 'Bangla title')
    click('lang')
    click('controls')
    check(g.mode === 'controls' && el('details').innerText.includes('Jump'), 'controls')
    click('close')
    g.mouse.capture = () => {} // test pointer lock separately from scripted fixtures
    click('play')
    step(3)
    for (const [code, axis, sign] of [
      ['ArrowUp', 'z', -1],
      ['ArrowDown', 'z', 1],
      ['ArrowRight', 'x', 1],
      ['ArrowLeft', 'x', -1],
    ]) {
      const start = p[axis]
      press(code, 4)
      check((p[axis] - start) * sign > 0.3, code)
    }
    press('Tab')
    check(a.roll > 0, 'Tab roll')
    step(21)
    go(0, -17)
    check(
      g.guidance.current === 'gate' &&
        el('guidance').innerText.includes('3 shards') &&
        g.guidance.ribbon.visible,
      'sealed gate',
    )
    check(g.guidance.path.length > 30 && g.guidance.path.every((q) => q.y > -0.42), 'trail stays on land')
    g.yaw = -1.4
    g.pitch = 0.31
    step(5)
  })
  await shot('03-jonaki')
  await run(() => {
    press('Escape')
    click('lang')
    click('resume')
    step(4)
    check(
      el('guidance').innerText.includes('জোনাকি') && el('stock').innerText.includes('পাপড়ি'),
      'localized guidance and HUD',
    )
  })
  await shot('04-map-bangla')
  await run(() => {
    click('pause')
    click('lang')
    click('smart')
    click('resume')
    press('KeyF')
    step(40)
    check(!g.guidance.current && !g.guidance.ribbon.visible && !el('guidance').textContent, 'disabled hints')
    click('pause')
    click('smart')
    click('resume')
    step(3)
    check(g.guidance.current === 'gate', 'reenabled hints')
    g.start()
    g.gems[0].visible = g.gems[2].visible = false
    g.count = 2
    go(0, -17)
    check(
      el('guidance').innerText.includes('1 shard remaining') && g.guidance.path.length > 2,
      'one shard left',
    )
    g.start()
    go(-4, 36)
    press('KeyE')
    check(g.fleet.riding === g.fleet.boats[0], 'board')
    press('KeyW', 40)
    g.pitch = 0.44
    check(g.fleet.speed > 8 && g.fleet.wake.some((w) => w.visible) && p.z < 24, 'forward and wake')
    press('KeyE')
    check(!!g.fleet.riding, 'refuse unsafe midriver exit')
  })
  await shot('05-sailing')
  await run(() => {
    press('KeyD', 20)
    check(p.x > -1, 'right')
    press('KeyA', 20)
    check(p.x < -2, 'left')
    press('KeyS', 90)
    press('KeyE')
    step(10)
    check(!g.fleet.riding && H(p.x, p.z) > 0.15 && p.y > H(p.x, p.z) && a.grounded, 'land on shore')
    for (const boat of g.fleet.boats.slice(1)) {
      g.fleet.board(g, boat)
      press('KeyE')
      check(!g.fleet.riding && H(p.x, p.z) > 0.15, 'additional landing')
      press('KeyE')
      check(g.fleet.riding === boat, 'reboard')
      const at = boat.position.clone()
      press('KeyW', 8)
      check(boat.position.distanceTo(at) > 0.1, 'other boat can sail')
      press('KeyE')
    }
    g.start()
    go(-5, 43)
    press('KeyE')
    check(g.mode === 'boatman' && el('details').innerText.includes('western'), 'boatman')
    click('lang')
    check(el('details').innerText.includes('পশ্চিম'), 'boatman Bangla')
  })
  await shot('06-boatman')
  await run(() => {
    click('lang')
    click('back')
    go(4, 46)
    press('KeyE')
    check(g.mode === 'shrine' && el('buy-blade').disabled, 'no free upgrades')
    click('back')
    go(38, 10)
    press('KeyE')
    check(g.bell, 'bell must be open before fighting wisps')
    for (const foe of g.enemies.slice(0, 6)) {
      g.hit(foe, foe.hp)
      check(g.extras.drops[g.enemies.indexOf(foe)].visible, 'petal drop')
      go(foe.p.x, foe.p.z)
    }
    check(g.pack.petals === 12, 'petals collected ' + g.pack.petals)
    go(4, 46)
    press('KeyE')
    for (const id of ['blade', 'mana', 'health', 'potions']) click('buy-' + id)
    check(
      g.pack.blade === 1 &&
        g.maxHP === 120 &&
        g.maxMana === 120 &&
        g.pack.potions === 3 &&
        g.pack.petals === 4,
      'purchases',
    )
  })
  await shot('07-shrine')
  await run(() => {
    click('back')
    a.hp = 43
    press('KeyH')
    check(a.hp === 93 && g.pack.potions === 2, 'heal')
    go(-4, 36)
    press('Escape')
    click('rain')
  })
  await shot('08-pause')
  await run(() => {
    click('resume')
    g.elapsed = 120
    skyStep()
    check(dusk.value > 0 && dusk.value < 0.1, 'smooth lighting')
    skyStep(70)
    check(dusk.value > 0.95, 'dusk')
    g.pitch = 0.08
    step()
  })
  await shot('09-rain')
  await run(() => {
    check(
      rain.rain.visible && rain.rings.visible && rain.rings.count > 0 && g.audio.nextThunder > 0,
      'rain ripples audio',
    )
    press('Escape')
    click('rain')
    click('resume')
    step()
    g.start()
    skyStep(80)
    g.count = 3
    g.gems.forEach((gem) => (gem.visible = false))
    g.bell = true
    g.open(g.places.gate, true)
    go(0, -20)
    check(g.awake, 'enter arena')
    go(0, -28)
    g.yaw = Math.PI
    g.pitch = 0.075
    boss.change('stun', 0.2)
    g.hit(boss, boss.life / 4)
    check(boss.hp === boss.life / 2 && boss.enraged && g.guidance.current === 'phase', 'phase two')
    step(14)
    skyStep(60)
    check(
      dusk.value > 0.96 && g.scene.children.some((m) => m.isInstancedMesh && m.count === 185),
      'twilight and lanterns',
    )
  })
  await shot('10-boss')
  await run(() => {
    check(!rain.rain.visible && !rain.rings.visible && !g.audio.nextThunder, 'rain stopped')
    g.start()
    skyStep(80)
    step(4)
  })
}
async function verifyGuidance() {
  await run(() => {
    const tip = (text) =>
      check(el('guidance').innerText === text, 'Expected ' + text + ' got ' + el('guidance').innerText)
    const counters = [
      [0, 'Step sideways or dodge (C/Tab) when it squashes down!'],
      [2, 'Dodge (C/Tab) or strafe when the lantern flares bright!'],
      [4, 'Leave the red warning ring before it strikes!'],
      [6, 'Dodge (C/Tab) sideways as it crouches, then strike while stunned!'],
      [7, 'Jump (Space) over the expanding golden ring!'],
      [8, 'Strafe between the three fireballs, then dodge the pounce!'],
    ]
    // Put attackers in the last tick of their telegraph. Damage and tips must
    // come from the live collision code, including projectile and ring travel.
    for (const [id, message] of counters) {
      g.start()
      const e = g.enemies[Math.min(id, 6)]
      g.bell = true
      g.awake = id >= 6
      if (g.awake) boss.show(true)
      p.copy(e.home)
      p.z += 2
      p.y = H(p.x, p.z) + 0.078
      for (let i = 0; i < 2; i++) {
        a.invulnerable = 0
        const hp = a.hp
        e.p.copy(e.home)
        e.start.copy(e.p)
        e.goal.copy(p)
        e.change('wind', 0.01)
        if (id === 7) {
          e.attacks = 1
          e.goal.copy(e.home)
          e.change('leap', 0.01)
          p.z = e.home.z + 4
        } else if (id === 8) {
          e.hp = 100
          p.z = e.home.z + 5
          e.goal.copy(p)
          g.shots.clear()
          g.fight(0.025, 0)
          e.change('rest', 1)
        }
        for (let j = 0; j < 40 && a.hp === hp; j++) g.fight(0.025, j * 0.025)
        check(a.hp < hp, 'attack did not connect ' + id)
        if (i === 0) check(!g.guidance.current, 'premature tip ' + id)
      }
      tip(message)
    }
    g.start()
    a.mana = 0
    press('KeyQ')
    tip('Out of Mana — land sword hits (Left Click/F) to recharge!')
    const until = g.guidance.until
    step(8)
    press('KeyQ')
    check(until === g.guidance.until, 'cooldown')
    a.stamina = 0
    press('Tab')
    tip('Wait a moment for Stamina to refill!')
    g.start()
    a.stamina = 0
    down('ShiftLeft')
    press('KeyW')
    up('ShiftLeft')
    tip('Wait a moment for Stamina to refill!')
    a.hp = 42
    g.hurt(p, 15, 'lunge')
    tip('Low HP! Press [H] for a Healing Lotus or collect glowing drops.')
    g.start()
    step(719)
    check(!g.guidance.current, 'idle too early')
    step(3)
    check(
      g.guidance.current === 'idle' &&
        g.guidance.path.length > 30 &&
        g.guidance.path.every((q) => q.y > -0.42),
      'idle path',
    )
    g.start()
    step()
    go(0, 20)
    step(30)
    check(
      g.guidance.current === 'water' && H(p.x, p.z) > 0.1 && g.guidance.ribbon.visible,
      'deep water rescue',
    )
    g.start()
    step()
    go(0, 20)
    press('Escape')
    click('smart')
    click('resume')
    step(30)
    check(!g.guidance.current && H(p.x, p.z) > 0.1, 'safety with hints disabled')
    press('Escape')
    click('smart')
    click('resume')
    g.start()
    go(4, 46)
    g.yaw = Math.PI
    press('KeyW', 40)
    check(g.guidance.current === 'stuck' && g.guidance.path.length > 2, 'blocked at shrine')
    g.start()
    go(0, -14)
    press('KeyF')
    check(g.guidance.current === 'gate', 'sealed gate attack')
    g.start()
    go(42, 11)
    check(
      g.guidance.current === 'bell' && el('guidance').innerText.includes('[E] or slash it [F]'),
      'bell instructions',
    )
    go(38, 12)
    g.yaw = Math.PI
    press('KeyF')
    check(g.bell && !g.places.puzzle.door.visible && g.score === 50, 'slash bell')
  })
  console.log('PASS six repeated attacks, resource tips, idle, stuck, rescue, bell and sealed gate')
}
async function verifyCombat() {
  await run(() => {
    const levels = []
    g.start()
    for (let i = 0; i < 3; i++) {
      g.start()
      g.hurt(p, 20, 'slam')
      levels[prefs.difficulty] = [100 - a.hp, boss.life, g.enemies[0].life]
      press('Escape')
      click('level')
      click('resume')
    }
    for (let i = 0; i < 3; i++)
      check(levels[0][i] < levels[1][i] && levels[1][i] < levels[2][i], 'difficulty ' + levels)
    g.start()
    g.pack.blade = 1
    go(-46, 15)
    g.yaw = Math.PI
    a.mana = 10
    press('KeyF')
    check(g.enemies[0].life - g.enemies[0].hp === 21 && a.mana >= 19, 'blade upgrade and mana gain')
    g.start()
    go(-44, 15)
    const foe = g.enemies[0],
      pos = foe.p.clone()
    a.mana = 99
    press('KeyR')
    check(!g.cooldown, 'requires full mana')
    a.mana = 100
    press('KeyR')
    check(g.cooldown === 18 && a.mana === 0 && g.extras.wave.visible && foe.hp === foe.life - 58, 'ultimate')
    step(7)
    check(pos.distanceTo(foe.p) > 1, 'knockback')
    a.mana = 100
    press('KeyR')
    check(foe.hp === foe.life - 58 && a.mana === 100, 'cooldown prevents recast')
    go(0, 46)
    step(730)
    press('KeyR')
    check(a.mana < 1 && g.cooldown > 17, 'ultimate reuse')
    g.start()
    g.awake = true
    boss.show(true)
    go(0, -27)
    boss.hp = boss.life / 2
    boss.attacks = 2
    boss.start.copy(boss.home)
    boss.goal.copy(boss.home)
    boss.change('leap', 0.01)
    step(1)
    check(g.shots.ripple.visible && g.secondWave > 1 && boss.state === 'stun', 'angry pattern')
    step(46)
    check(
      g.shots.echo.visible && g.shots.ripple.visible && g.shots.radius > 12 && g.shots.echoRadius < 1,
      'separate faster shockwaves',
    )
    step(44)
    check(a.hp === 56 && g.guidance.current === 'roar', 'double hit')
    g.start()
    go(38, 10)
    press('KeyE')
    a.hp = 5
    g.hurt(p, 28, 'slam')
    check(
      g.mode === 'defeat' &&
        el('details').innerText.includes('What to try next') &&
        el('details').innerText.includes('Leave the red warning ring'),
      'defeat coach',
    )
    click('lang')
    check(el('details').innerText.includes('লাল বৃত্ত'), 'localized defeat')
  })
  await shot('11-defeat')
  await run(() => {
    click('lang')
    click('respawn')
    step()
    check(
      g.mode === 'playing' && a.hp === 100 && g.bell && g.score === 50 && Math.abs(p.x - 41) < 1,
      'checkpoint respawn',
    )
    g.hurt(p, 200, 'pounce')
    click('again')
    check(!g.bell && g.score === 0, 'restart')
  })
  console.log('PASS difficulty, ultimate damage, knockback, cooldown, phase two, defeat and checkpoint')
}
async function verifyStorage() {
  const saved = await run(() => {
    g.start()
    go(38, 10)
    press('KeyE')
    for (const e of g.enemies.slice(0, 2)) {
      g.hit(e, e.hp)
      go(e.p.x, e.p.z)
    }
    go(4, 46)
    press('KeyE')
    click('buy-blade')
    click('back')
    a.hp = 40
    press('KeyH')
    go(-44, 10)
    step(4)
    const canvas = el('map')
    const countColor = (r, green, b) => {
      const pixels = canvas.getContext('2d').getImageData(0, 0, 360, 360).data
      let n = 0
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] === r && pixels[i + 1] === green && pixels[i + 2] === b) n++
      return n
    }
    const before = countColor(112, 255, 241)
    check(
      countColor(241, 169, 97) > 100 &&
        countColor(33, 142, 154) > 500 &&
        countColor(255, 242, 186) > 100 &&
        countColor(255, 255, 255) > 200,
      'landmark, river, boats and NPC markers',
    )
    press('KeyE')
    step(4)
    check(g.count === 1 && countColor(112, 255, 241) < before, 'shard marker removed')
    const start = canvas.toDataURL()
    g.yaw += 1
    step(5)
    const turn = canvas.toDataURL()
    press('KeyW', 10)
    check(turn !== start && turn !== canvas.toDataURL(), 'player direction and movement')
    press('KeyM')
    press('Escape')
    click('smart')
    click('rain')
    click('level')
    click('lang')
    check(
      el('details').innerText.includes('কঠিন') && el('details').innerText.includes('বৃষ্টি'),
      'Bangla pause',
    )
    return g.score
  })
  await page.reload()
  await setup()
  await run((score) => {
    g.mouse.capture = () => {}
    check(
      el('play').innerText.includes('চালিয়ে') &&
        prefs.bn &&
        prefs.rain &&
        prefs.muted &&
        !prefs.hints &&
        prefs.difficulty === 2,
      'saved preferences',
    )
    click('play')
    step(3)
    check(
      g.count === 1 &&
        g.bell &&
        g.score === score &&
        g.pack.petals === 1 &&
        g.pack.blade === 1 &&
        g.pack.potions === 1 &&
        g.kills === 2 &&
        Math.abs(p.x + 44) < 1,
      'restored progress',
    )
    press('Escape')
    click('reset')
    click('back')
    check(g.mode === 'paused' && g.count === 1, 'cancel reset')
    click('home')
    click('titleReset')
    click('confirm')
    check(
      g.mode === 'title' &&
        !localStorage.getItem('meghnara.v1') &&
        !prefs.bn &&
        !prefs.rain &&
        !prefs.muted &&
        prefs.hints &&
        prefs.difficulty === 1 &&
        !g.journal.run &&
        g.count === 0,
      'reset save',
    )
  }, saved)
  console.log('PASS map marker pixels, shard collection, reload, inventory, settings and reset')
}
async function verifyTouch() {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  const finger = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] })
  const tap = async (selector) => {
    const box = await page.locator(selector).boundingBox()
    assert(box, selector)
    await finger('touchStart', box.x + box.width / 2, box.y + box.height / 2)
    await finger('touchEnd')
    await run(() => step(2))
  }
  const action = (code) => tap('[data-key="' + code + '"]')
  const layout = () =>
    run(() => {
      const controls = [
        ...document.querySelectorAll(
          '#touch button,#stick,#photo,#pause,#shards,#bars,#score,#stock,#map,#timer,#compass,#guidance,#prompt,#boss',
        ),
      ]
        .filter((el) => el.offsetWidth)
        .map((el) => [el.id || el.dataset.key, el.getBoundingClientRect()])
      for (const [name, r] of controls) {
        check(
          r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
          'outside screen ' + name,
        )
        for (const [other, q] of controls)
          if (name !== other)
            check(
              r.bottom <= q.top || r.top >= q.bottom || r.left >= q.right || r.right <= q.left,
              'overlap ' + name + ' / ' + other + ' at ' + innerWidth + 'x' + innerHeight,
            )
      }
    })
  await page.setViewportSize({ width: 390, height: 780 })
  await tap('#play')
  await run(() => {
    go(-4, 36)
    step(720)
  })
  await shot('13-mobile')
  await layout()
  await action('KeyE')
  assert(await run(() => !!g.fleet.riding), 'touch board')
  await action('KeyE')
  assert(await run(() => !g.fleet.riding), 'touch disembark')
  await run(() => {
    g.start()
    step(4)
  })
  const stick = await page.locator('#stick').boundingBox()
  const x = stick.x + stick.width / 2,
    y = stick.y + stick.height / 2
  await finger('touchStart', x, y)
  await finger('touchMove', x, y - 35)
  await run(() => step(14))
  await finger('touchEnd')
  await run(() => {
    step()
    check(p.z < 45 && g.stick.length() === 0, 'stick')
  })
  const yaw = await run(() => g.yaw)
  await finger('touchStart', 160, 360)
  await finger('touchMove', 225, 370)
  await finger('touchEnd')
  assert.notEqual(await run(() => g.yaw), yaw)
  await action('Space')
  await run(() => {
    check(a.vy > 0, 'touch jump')
    step(40)
  })
  await action('KeyF')
  await run(() => {
    check(a.strike > 0, 'touch slash')
    step(20)
  })
  await action('KeyQ')
  await run(() => {
    check(a.mana < 90 && g.shots.shots.some((s) => s.root.visible), 'touch bolt')
    step(20)
  })
  await action('KeyC')
  await run(() => {
    check(a.roll > 0 && a.invulnerable > 0, 'touch roll')
    step(120)
    a.hp = 40
  })
  await action('KeyH')
  await run(() => check(a.hp === 90 && g.pack.potions === 1, 'touch heal'))
  await action('KeyR')
  await run(() => check(g.cooldown > 17 && a.mana < 2, 'touch ultimate'))
  await tap('#photo')
  assert(await page.locator('#ui').isHidden())
  await finger('touchStart', 170, 300)
  await finger('touchEnd')
  await run(() => {
    step(2)
    check(!g.photo && a.strike === 0, 'tap to exit photo')
  })
  await tap('#pause')
  await tap('#lang')
  await tap('#resume')
  await run(() => {
    go(42, 11)
    step(4)
  })
  await shot('14-mobile-bangla')
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [430, 932],
    [667, 375],
    [844, 390],
    [915, 412],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    if (width === 844) await shot('15-landscape')
    await layout()
  }
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await page.setViewportSize(desktop)
  await run(() => {
    g.start(true)
    click('lang')
  })
  console.log('PASS phone and tablet layouts, touch joystick, camera and all actions')
}
async function verifyMouse() {
  if (await page.locator('#full').isVisible()) {
    await page.click('#full')
    await page.waitForFunction(() => document.fullscreenElement)
    await page.click('#full')
    await page.waitForFunction(() => !document.fullscreenElement)
  }
  await page.click('#sound')
  assert(await run(() => g.audio.muted && prefs.muted))
  await page.click('#sound')
  await run(() => {
    click('difficulty')
    check(prefs.difficulty === 2, 'Hard')
    click('difficulty')
    check(prefs.difficulty === 0, 'Easy')
    click('difficulty')
    check(prefs.difficulty === 1, 'Normal')
  })
  await page.click('#play')
  await page.waitForFunction(() => document.pointerLockElement)
  const yaw = await run(() => g.yaw)
  await page.mouse.move(600, 300, { steps: 4 })
  await run((old) => {
    step(4)
    check(g.yaw !== old && a.root.rotation.y === g.yaw, 'mouse facing')
  }, yaw)
  await page.keyboard.down('w')
  await run(() => {
    const from = p.clone()
    step(8)
    const d = p.clone().sub(from).normalize()
    check(d.x * Math.sin(g.yaw) + d.z * Math.cos(g.yaw) > 0.92, 'camera-relative W')
  })
  await page.keyboard.up('w')
  await page.mouse.click(530, 330)
  await run(() => {
    step()
    check(a.strike > 0, 'left click')
    step(16)
  })
  await page.mouse.click(530, 330, { button: 'right' })
  await run(() => {
    step()
    check(a.mana < 90, 'right click')
  })
  await page.keyboard.press('p')
  assert(await page.locator('#ui').isHidden())
  const frozen = await run(() => g.elapsed)
  await run(() => step(50))
  assert.equal(await run(() => g.elapsed), frozen)
  await page.keyboard.press('p')
  assert(await page.locator('#hud').isVisible())
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.pointerLockElement && g.mode === 'paused')
  await page.click('#keysHelp')
  await page.click('#close')
  await page.click('#camera')
  await page.waitForFunction(() => g.photo)
  await page.keyboard.press('p')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => g.mode === 'paused')
  await page.click('#reset')
  await page.click('#confirm')
  console.log('PASS mouse lock, movement, sword, bolt, sound, difficulty and photo mode')
}

async function playthrough() {
  const result = await run(() => {
    g.start()
    const move = (x, z) => {
      let frames = 0
      down('KeyW')
      down('ShiftLeft')
      while (Math.hypot(x - p.x, z - p.z) > 0.45 && frames++ < 160 && g.mode === 'playing') {
        g.yaw = Math.atan2(x - p.x, z - p.z)
        step()
      }
      up('KeyW')
      up('ShiftLeft')
      check(frames < 160, 'blocked at ' + x + ',' + z)
    }
    const walk = (...points) => points.forEach(([x, z]) => move(x, z))
    const fight = (group) => {
      down('KeyF')
      for (let i = 0; i < 1600 && g.mode === 'playing'; i++) {
        const d = (e) => Math.hypot(e.p.x - p.x, e.p.z - p.z)
        const foe = group.filter((e) => e.hp > 0).sort((u, v) => d(u) - d(v))[0]
        if (!foe) break
        g.yaw = Math.atan2(foe.p.x - p.x, foe.p.z - p.z)
        const range = d(foe)
        if (range > 2.26 + foe.radius) g.keys.add('KeyW')
        else up('KeyW')
        if (range < 2.64 + foe.radius) g.keys.add('KeyF')
        else up('KeyF')
        if (foe.state === 'wind' && foe.timer < 0.2 && !a.roll && a.stamina > 18) {
          up('KeyW')
          down('KeyD')
          down('KeyC')
          up('KeyC')
          up('KeyD')
        }
        for (const [ring, r] of [
          [g.shots.ripple, g.shots.radius],
          [g.shots.echo, g.shots.echoRadius],
        ]) {
          if (ring.visible && Math.abs(Math.hypot(ring.position.x - p.x, ring.position.z - p.z) - r) < 3) {
            down('Space')
            up('Space')
          }
        }
        step()
      }
      up('KeyW')
      up('KeyF')
    }
    walk([-7, 40], [-22, 36], [-32, 26], [-43, 21])
    fight(g.enemies.slice(0, 2))
    move(-44, 10)
    press('KeyE')
    walk([-41, -9], [-31, -16], [-40, -29])
    fight(g.enemies.slice(4, 6))
    move(-38, -39)
    press('KeyE')
    walk([-27, -35], [-23, -18], [-12, -10], [0, -9], [17, -5], [34, -11], [34, 9], [38, 10])
    press('KeyE')
    walk([42, 10], [42, 7])
    fight(g.enemies.slice(2, 4))
    move(42, 2)
    press('KeyE')
    check(g.count === 3 && g.bell && !g.places.gate.door.visible, 'all three shards')
    walk([34, -11], [17, -5], [0, -9], [0, -20], [0, -27])
    fight([boss])
    check(
      g.mode === 'victory' && g.score === 3960 && el('details').innerText.includes('3,960'),
      'victory ' + g.mode + ' ' + g.score,
    )
    click('lang')
    check(
      el('details').innerText.includes('সেরা সময়') && el('details').innerText.includes('৩,৯৬০'),
      'localized victory',
    )
    return [g.score, g.kills, g.journal.best]
  })
  await shot('12-victory')
  await page.reload()
  await setup()
  assert.equal(await run(() => g.journal.best), result[2])
  await run(() => {
    check(!g.journal.run, 'clear finished run')
    click('titleReset')
    click('confirm')
  })
  console.log('PASS full playthrough, points, spirits and saved best time', result)
}
try {
  await page.goto(url)
  await setup()
  await verifyMouse()
  await scenarios()
  await verifyGuidance()
  await verifyCombat()
  await verifyStorage()
  await playthrough()
  await verifyTouch()
} finally {
  console.log('Browser errors', errors)
  await browser.close()
  await server.close()
}
assert.deepEqual(errors, [])
