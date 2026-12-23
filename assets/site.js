// Language and look switches, shared by both samples.
// data-t: text, data-alt / data-label: alt text and accessible name, data-src: image that follows {lang} and {look}
const root = document.documentElement
const all = s => [...document.querySelectorAll(s)]
const AR = { title: document.title }
for (const e of all('[data-t]')) AR[e.dataset.t] = e.innerHTML
for (const e of all('[data-label]')) AR[e.dataset.label] ??= e.ariaLabel

// The moving strips need a second copy to loop without a gap
for (const s of all('.strip > ul')) {
  const copy = s.cloneNode(true)
  copy.ariaHidden = 'true'
  s.after(copy)
}

const saved = k => { try { return localStorage.getItem(k) } catch { } }
const save = (k, v) => { try { localStorage.setItem(k, v) } catch { } }
let lang = saved('nexus-lang') ?? 'ar'
let look = saved('nexus-look') ?? 'm'

function render() {
  const t = lang === 'ar' ? AR : TEXT[lang]
  root.lang = lang
  root.dir = lang === 'ar' ? 'rtl' : 'ltr'
  root.dataset.look = look
  document.title = t.title
  for (const e of all('[data-t]')) e.innerHTML = t[e.dataset.t]
  for (const e of all('[data-label]')) e.ariaLabel = t[e.dataset.label]
  for (const e of all('[data-alt]')) e.alt = t[e.dataset.alt]
  for (const e of all('[data-src]')) {
    const src = e.dataset.src.replace('{lang}', lang).replace('{look}', look)
    if (e.getAttribute('src') !== src) e.src = src
  }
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
