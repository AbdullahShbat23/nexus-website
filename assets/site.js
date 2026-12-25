// Language and look switches, shared by both pages.
// data-t: text, data-alt / data-label: alt text and accessible name, data-src: image that follows {lang} and {look}
// Images with {lang} have no src in the HTML, so a visitor downloads one language only
const all = s => [...document.querySelectorAll(s)]
const AR = {}
for (const e of all('[data-t]')) AR[e.dataset.t] = e.innerHTML
for (const e of all('[data-label]')) AR[e.dataset.label] ??= e.ariaLabel

// The moving strips need a second copy to loop without a gap
for (const s of all('.strip > ul')) {
  const copy = s.cloneNode(true)
  copy.ariaHidden = 'true'
  s.after(copy)
}

const save = (k, v) => { try { localStorage.setItem(k, v) } catch { } }

function numbers() {
  const number = n => (+n).toLocaleString(lang === 'ro' ? 'ro' : 'en')
  for (const e of all('[data-num]')) e.textContent = number(e.dataset.num)
  for (const e of all('[data-usd]')) e.textContent = lang === 'ro' ? number(e.dataset.usd) + '\u00a0$' : '$' + number(e.dataset.usd)
}

function render() {
  const t = lang === 'ar' ? AR : TEXT[lang]
  root.lang = lang
  root.dir = lang === 'ar' ? 'rtl' : 'ltr'
  root.dataset.look = look
  for (const e of all('[data-t]')) e.innerHTML = t[e.dataset.t]
  for (const e of all('[data-label]')) e.ariaLabel = t[e.dataset.label]
  for (const e of all('[data-alt]')) e.alt = t[e.dataset.alt]
  for (const e of all('[data-src]')) {
    const src = e.dataset.src.replace('{lang}', lang).replace('{look}', look)
    if (e.getAttribute('src') !== src) e.src = src
  }
  numbers()
  for (const b of all('[data-lang]')) b.ariaPressed = b.dataset.lang === lang
  for (const b of all('[data-look-to]')) b.ariaPressed = b.dataset.lookTo === look
}

// Wait for the images on screen, so the new look does not appear with empty boxes
const visibleImages = () => Promise.race([
  Promise.all(all('img').filter(i => {
    const r = i.getBoundingClientRect()
    return r.bottom > 0 && r.top < innerHeight
  }).map(i => i.decode().catch(() => { }))),
  new Promise(done => setTimeout(done, 1500))
])

async function changeLook(to, button) {
  if (to === look) return
  const swap = () => { look = to; save('nexus-look', to); render(); return visibleImages() }
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return swap()
  const r = button.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  await document.startViewTransition(swap).ready
  root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
    { duration: 700, easing: 'cubic-bezier(.3, 0, .1, 1)', pseudoElement: '::view-transition-new(root)' })
}

for (const b of all('[data-lang]')) b.onclick = () => { lang = b.dataset.lang; save('nexus-lang', lang); render() }
for (const b of all('[data-look-to]')) b.onclick = () => changeLook(b.dataset.lookTo, b)
render()
// Shown when the letters are here, so the text does not jump, or after a second
const shown = Promise.race([letters, new Promise(done => setTimeout(done, 1000))]).then(() => root.style.display = '')

// Hero ring: one full turn when the page opens, then it follows taps and swipes
const ring = document.querySelector('.ring')
if (ring) {
  const stage = ring.parentElement
  let turn = 0, frame, dragged

  const show = to => {
    turn = to
    ring.style.setProperty('--turn', to)
    const front = (Math.round(to) % 7 + 7) % 7
    for (const e of all('[data-go]')) e.ariaPressed = +e.dataset.go === front
  }
  const spin = (to, ms) => {
    cancelAnimationFrame(frame)
    const from = turn, start = performance.now()
    const step = now => {
      const p = ms ? Math.min(1, Math.max(0, now - start) / ms) : 1
      show(from + (to - from) * (p < .5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2))
      if (p < 1) frame = requestAnimationFrame(step)
    }
    step(start)
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  document.addEventListener('click', e => {
    const to = e.target.closest('[data-go]')
    if (!to || dragged) return
    const way = ((to.dataset.go - turn) % 7 + 7) % 7
    spin(turn + (way > 3.5 ? way - 7 : way), still ? 0 : 900)
  })
  stage.onpointerdown = down => {
    cancelAnimationFrame(frame)
    const from = turn, width = stage.clientWidth / 3 * (root.dir === 'rtl' ? 1 : -1)
    const move = e => { if (dragged ||= Math.abs(e.x - down.x) > 6) show(from + (e.x - down.x) / width) }
    const end = () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', end)
      removeEventListener('pointercancel', end)
      if (dragged) spin(Math.round(turn), still ? 0 : 400)
      setTimeout(() => dragged = false)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', end)
    addEventListener('pointercancel', end)
  }
  show(0)
  new MutationObserver(() => show(turn)).observe(document.querySelector('.define'), { childList: true })
  if (!still) shown.then(visibleImages).then(() => spin(7, 4600))
}

// Partners: cards of one height, stacked only if a whole card fits under the header
const pile = document.querySelector('.pile')
function stack() {
  pile.style.setProperty('--tall', 'auto')
  const tall = Math.max(...[...pile.children].map(e => e.offsetHeight))
  pile.style.setProperty('--tall', tall + 'px')
  pile.classList.toggle('stack', tall + 130 < innerHeight)
}
if (pile) {
  new ResizeObserver(stack).observe(document.querySelector('.pile h2'))
  addEventListener('resize', stack)
  document.fonts.addEventListener('loadingdone', stack)
}

// Partners: the slider and the table rows show one scenario
const subs = document.querySelector('#subs')
if (subs) {
  const rows = all('tbody tr')
  const pick = k => {
    subs.value = k
    const [people, month, year] = rows[k].children
    document.querySelector('output').dataset.num = people.dataset.num
    const [a, b] = all('.model dd')
    a.dataset.usd = month.dataset.usd
    b.dataset.usd = year.dataset.usd
    rows.forEach((r, i) => r.classList.toggle('on', i === +k))
    numbers()
  }
  subs.oninput = () => pick(subs.value)
  rows.forEach((r, i) => r.onclick = () => pick(i))
  pick(0)
}

// Features: the line in the middle of the screen decides what the phone shows
const lines = all('.list li')
const reading = new IntersectionObserver(seen => {
  const line = seen.findLast(e => e.isIntersecting)?.target
  if (!line) return
  for (const e of lines) e.classList.toggle('on', e === line)
  for (const e of document.querySelector('.show div').children) e.classList.toggle('on', e.dataset.shot === line.dataset.shot)
}, { rootMargin: '-55% 0px -44.9%' })
for (const e of lines) reading.observe(e)
