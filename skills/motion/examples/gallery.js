import { mount, run, toast, palette, closeSheet, count, flow, reveal, saved } from '../kit/details.js'
import { spring, toLinear } from '../kit/spring.js'

const $ = (s) => document.querySelector(s)
const root = document.documentElement
const keep = (k, v) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// ---- theme and appearance
const theme = $('#theme'), look = $('#look')
theme.value = root.getAttribute('data-tw-theme') ?? 'none'
theme.addEventListener('change', () => { theme.value === 'none' ? root.removeAttribute('data-tw-theme') : root.setAttribute('data-tw-theme', theme.value); keep('details.theme', theme.value) })
const showLook = () => { const dark = root.classList.contains('dark'); look.setAttribute('aria-pressed', String(dark)) }
const flip = (e) => reveal(() => { keep('details.look', root.classList.toggle('dark') ? 'dark' : 'light'); showLook() }, e)
showLook()
look.addEventListener('click', flip)
$('#look-2').addEventListener('click', flip)

// ---- spring lab
const lab = () => ({ duration: $('#dur').value / 1000, bounce: $('#bou').value / 100 })
function drawSpring() {
  const s = spring(lab()), span = 1.2
  $('#line').setAttribute('d', Array.from({ length: 121 }, (_, i) => `${i ? 'L' : 'M'}${((i / 120) * 400).toFixed(1)} ${(210 - 150 * s.value((i / 120) * span)).toFixed(1)}`).join(''))
  const { easing, ms } = toLinear(lab())
  $('#css').dataset.dCopy = `transition: translate ${ms}ms ${easing};`
}
let side = 0
function play() {
  const puck = $('#puck'), far = puck.parentElement.clientWidth - 44, at = getComputedStyle(puck).translate
  side = 1 - side
  const { easing, ms } = toLinear(lab())
  puck.style.translate = `${side * far}px`
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) puck.animate({ translate: [at === 'none' ? '0px' : at, `${side * far}px`] }, { duration: ms, easing })
}
for (const id of ['#dur', '#bou']) { $(id).addEventListener('input', drawSpring); $(id).addEventListener('change', play) }
$('#play').addEventListener('click', play)
drawSpring()

// ---- specimens
mount(document)
$('#run-ok').addEventListener('click', (e) => run(e.currentTarget, () => wait(900), { done: 'Saved' }))
$('#run-bad').addEventListener('click', (e) => run(e.currentTarget, async () => { await wait(700); throw new Error('offline') }).catch(() => toast({ title: 'Could not save', note: 'You are offline. Your text is still here.', kind: 'error' })))
$('#hold').addEventListener('details:confirm', () => toast({ title: 'Project deleted', action: { label: 'Undo', run: () => toast('Project restored') } }))
let n = 0
$('#toast-undo').addEventListener('click', () => { n += 1; toast({ title: `Message ${n} archived`, action: { label: 'Undo', run: () => toast('Back in your inbox') } }) })
$('#toast-error').addEventListener('click', () => toast({ title: 'Connection lost', note: 'Changes are kept on this device.', kind: 'error' }))

const radios = [...$('#seg').children].filter((el) => el.matches('button'))
const choose = (i, focus) => radios.forEach((r, k) => { r.setAttribute('aria-checked', String(k === i)); r.tabIndex = k === i ? 0 : -1; if (focus && k === i) r.focus() })
radios.forEach((r, i) => {
  r.addEventListener('click', () => choose(i))
  r.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); choose((i + d + radios.length) % radios.length, true) } })
})
$('.links').addEventListener('click', (e) => e.preventDefault())

const sheet = $('#sheet')
$('#open-sheet').addEventListener('click', () => sheet.showModal())
$('#sheet-cancel').addEventListener('click', () => closeSheet(sheet))
$('#sheet-ok').addEventListener('click', () => { closeSheet(sheet); toast('Link copied') })

$('#mini').addEventListener('submit', (e) => { e.preventDefault(); toast('Check your inbox') })
$('#code').addEventListener('details:complete', (e) => toast(`Code ${e.detail.code} received`))
$('#settings').addEventListener('submit', (e) => { e.preventDefault(); run(e.submitter, () => wait(700), { done: 'Saved', rest: 0 }).then(() => saved(e.target)) })

let visitors = 1284
count($('#visitors'), visitors)
$('#more').addEventListener('click', () => { visitors += Math.ceil(Math.random() * 90); count($('#visitors'), visitors) })
let down = false
$('#sort').addEventListener('click', () => { down = !down; flow($('#people'), () => $('#people').append(...[...$('#people').children].sort((a, b) => (parseInt(b.lastChild.textContent) - parseInt(a.lastChild.textContent)) * (down ? 1 : -1)))) })
for (const b of document.querySelectorAll('[data-wait]')) b.addEventListener('click', async () => {
  const box = $('#load')
  box.innerHTML = '<span class="d-skeleton" style="width:80%"></span><span class="d-skeleton" style="width:55%"></span>'
  await wait(Number(b.dataset.wait))
  box.textContent = `Answered in ${b.dataset.wait} ms.`
})

// ---- palette over the page itself
const mac = /Mac|iPhone|iPad/.test(navigator.platform)
$('#mod').textContent = mac ? '⌘K' : 'Ctrl K'
const box = palette({
  placeholder: 'Find an interaction or a theme',
  items: () => [
    ...[...document.querySelectorAll('.set article')].map((a) => ({ label: a.querySelector('h3').textContent, words: a.querySelector('code').textContent, group: a.closest('.set').querySelector('h2').textContent, run: () => a.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }) })),
    ...[...theme.options].map((o) => ({ label: `Theme: ${o.textContent}`, group: 'Themes', run: () => { theme.value = o.value; theme.dispatchEvent(new Event('change')) } })),
    { label: 'Switch light and dark', group: 'Themes', run: () => flip() },
  ],
})
$('#open-palette').addEventListener('click', box.open)
$('#open-palette-2').addEventListener('click', box.open)
