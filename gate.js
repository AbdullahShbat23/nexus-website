// The site's texts and pictures are stored encrypted. The password makes the key that opens them, in the visitor's browser.
import { salt, rounds } from './lock.js'

const TEXT = {
  ar: ['هذا الموقع خاص', 'كلمة السر', 'افتح الموقع', 'كلمة السر غير صحيحة. حاول مرة أخرى.', 'تعذّر تحميل الموقع. تحقق من الاتصال وحاول مرة أخرى.'],
  en: ['This site is private', 'Password', 'Open the site', 'Wrong password. Try again.', 'The site could not load. Check your connection and try again.'],
  ro: ['Acest site este privat', 'Parolă', 'Deschide site-ul', 'Parolă greșită. Încearcă din nou.', 'Site-ul nu s-a încărcat. Verifică conexiunea și încearcă din nou.']
}
const bytes = hex => Uint8Array.from(hex.match(/../g), h => parseInt(h, 16))
const saved = (store, k) => { try { return store().getItem(k) } catch { } }
const save = (store, k, v) => { try { store().setItem(k, v) } catch { } }
const device = () => localStorage, tab = () => sessionStorage
const $ = s => document.querySelector(s)

const toKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
async function open(key, name) {
  const answer = await fetch('data/' + name)
  if (!answer.ok) throw new Error('missing ' + name)
  const data = await answer.arrayBuffer()
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12))
}
const blob = (data, type) => URL.createObjectURL(new Blob([data], { type }))

// Replaces this page with the real one. window.picture gives site.js each picture, opened when it is needed
async function enter(raw) {
  const key = await toKey(raw)
  const site = JSON.parse(new TextDecoder().decode(await open(key, 'site')))
  const opened = {}
  window.picture = path => opened[path] ??= open(key, site.pictures[path]).then(data => blob(data, 'image/webp')).catch(e => { delete opened[path]; throw e })
  const page = location.pathname.endsWith('/partners.html') ? 'partners.html' : 'index.html'
  const html = site.pages[page].replace(/\{\{(.+?)\}\}/g, (_, file) => blob(site.scripts[file], 'text/javascript'))
  document.open()
  document.write(html)
  document.close()
}

let lang = saved(device, 'nexus-lang') ?? navigator.languages.map(l => l.slice(0, 2)).find(l => TEXT[l]) ?? 'ar'
let problem
function render() {
  const t = TEXT[lang]
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  $('h1').textContent = t[0]
  $('label').textContent = t[1]
  $('.pill').textContent = t[2]
  $('#problem').textContent = problem ? t[problem] : ''
  $('input').ariaInvalid = problem === 3
  for (const b of document.querySelectorAll('[data-lang]')) b.ariaPressed = b.dataset.lang === lang
}
// A wrong key fails with OperationError, a lost connection with another error
const failed = e => { problem = e.name === 'OperationError' ? 3 : 4; render() }

for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { lang = b.dataset.lang; save(device, 'nexus-lang', lang); render() }
$('form').onsubmit = async e => {
  e.preventDefault()
  $('.pill').disabled = true
  problem = undefined
  render()
  try {
    const word = await crypto.subtle.importKey('raw', new TextEncoder().encode($('input').value.trim()), 'PBKDF2', false, ['deriveBits'])
    const raw = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: bytes(salt), iterations: rounds }, word, 256))
    await enter(raw)
    // Kept until this tab closes, so the second page opens without asking again
    save(tab, 'nexus-key', Array.from(raw, b => b.toString(16).padStart(2, '0')).join(''))
  } catch (e) {
    failed(e)
    $('.pill').disabled = false
    $('input').select()
  }
}

const known = saved(tab, 'nexus-key')
let inside = false
if (known) try { await enter(bytes(known)); inside = true } catch (e) { if (e.name !== 'OperationError') failed(e) }
if (!inside) {
  render()
  document.body.hidden = false
  $('input').focus()
}
