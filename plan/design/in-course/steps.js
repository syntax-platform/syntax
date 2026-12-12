// The pieces at the top of a lesson, and the two moments they move. Mockup only.
const SIGN = {
  first: '<svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3L12.5 5"/></svg>',
  shown: '<svg viewBox="0 0 16 16"><path d="M13 8.5a5 5 0 1 1-1.5-4.1M13 2v3.2H9.8"/></svg>',
  skip: '<svg viewBox="0 0 16 16"><path d="M4.5 8h7"/></svg>',
}
SIGN.miss = SIGN.first
const SAID = { first: 'right first time', miss: 'right after a miss', shown: 'answer shown', skip: 'skipped', now: 'this page', todo: 'to come' }

function drawSteps(el, pages, rail) {
  const at = pages.indexOf('now'), each = el.clientWidth / pages.length
  el.setAttribute('role', 'progressbar')
  el.setAttribute('aria-valuetext', at < 0 ? 'All pages done' : `Page ${at + 1} of ${pages.length}`)
  el.className = rail ? 'rail' : `steps ${each < 17 ? 'tiny' : each < 34 ? 'many' : ''}`
  if (rail) {
    const look = { first: 'on', miss: 'on dot', shown: 'shown', skip: 'skip' }
    el.innerHTML = `<div class="groove">${pages.map(p => `<i class="${look[p] || ''}"></i>`).join('')}</div>` +
      (at < 0 ? '' : `<span class="puck" style="left:clamp(18px, ${((at + 0.5) / pages.length) * 100}%, calc(100% - 18px))">${at + 1}</span>`)
    return
  }
  el.innerHTML = pages.map((p, i) => `<span class="step ${p}" title="Page ${i + 1}, ${SAID[p]}">${p === 'todo' ? '' : `<span class="face"><span class="lit"></span>${p === 'now' ? `<b>${i + 1}</b>` : SIGN[p]}</span><span class="ping"></span>`}</span>`).join('')
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// A piece fills: colour runs in from the left, the sign lands, the piece hops once, a ring leaves it.
function fillStep(el, i) {
  const s = el.children[i]
  if (!s?.matches('.step') || still()) return
  const out = 'cubic-bezier(.2,.8,.2,1)'
  s.querySelector('.lit').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 300, easing: out, fill: 'backwards' })
  s.querySelector('svg').animate([{ transform: 'scale(0) rotate(-25deg)' }, { transform: 'scale(1.5)', offset: 0.6 }, { transform: 'none' }], { duration: 320, delay: 180, easing: 'ease-out', fill: 'backwards' })
  if (!s.matches('.first, .miss')) return
  s.animate([{ transform: 'none' }, { transform: 'translateY(2px) scale(.94)', offset: 0.2 }, { transform: 'translateY(-6px) scale(1.16)', offset: 0.55 }, { transform: 'none' }], { duration: 460, delay: 120, easing: 'ease-out' })
  s.querySelector('.ping').animate([{ opacity: 0.8, transform: 'none' }, { opacity: 0, transform: 'scale(1.35, 1.9)' }], { duration: 420, delay: 340, easing: out })
}

// Moving on: the pieces take their new places first, then slide and grow there from where they were.
function growStep(el, i, change, then) {
  const before = [...el.children].map(c => c.getBoundingClientRect())
  change()
  if (still() || !el.matches('.steps')) return setTimeout(then, 500)
  ;[...el.children].forEach((c, k) => {
    const a = before[k], b = c.getBoundingClientRect()
    c.style.transformOrigin = 'left center'
    const from = `translateX(${a.left - b.left}px) scale(${a.width / b.width}, ${k === i ? a.height / b.height : 1})`
    c.animate(k === i ? [{ transform: from }, { transform: 'scale(1.08, 1.12)', offset: 0.65 }, { transform: 'none' }] : [{ transform: from }, { transform: 'none' }], { duration: k === i ? 380 : 260, easing: 'cubic-bezier(.2,.8,.2,1)' })
  })
  setTimeout(then, 1000)
}
