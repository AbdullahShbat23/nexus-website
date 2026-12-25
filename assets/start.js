// Runs before the page is drawn: picks the language and the look, and keeps the page hidden until site.js has put them in (3 seconds at most)
const root = document.documentElement
const saved = k => { try { return localStorage.getItem(k) } catch { } }
// First visit: the language of the phone, Arabic if it is not one of ours
let lang = saved('nexus-lang') ?? navigator.languages.map(l => l.slice(0, 2)).find(l => ['ar', 'en', 'ro'].includes(l)) ?? 'ar'
let look = saved('nexus-look') ?? 'm'
root.style.display = 'none'
setTimeout(() => root.style.display = '', 3000)
// The letters of this language, asked for early
const letters = document.fonts.load('1em Wide', { ar: 'N\u0639', ro: 'N\u0219' }[lang] ?? 'N').catch(() => { })
