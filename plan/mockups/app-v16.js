/* app-v16: review toolbar, hash routing (#screen or #screen/sub), and the few moving parts. Not production code. */
(function () {
  'use strict'
  var $ = function (s, r) { return (r || document).querySelector(s) }
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }
  var app = $('#app'), frame = $('#frame')
  var motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!motion) app.classList.remove('anim')

  /* ---------- Screens, their sub-views, and the notes drawer ---------- */
  var SUBS = {
    dashboard: { label: 'State', def: 'learning', items: [['learning', 'Learning'], ['before', 'Before it starts'], ['list', 'On the list'], ['new', 'New'], ['checking', 'Payment check']] },
    live: { label: 'Tab', def: 'scheduled', items: [['scheduled', 'Scheduled'], ['recorded', 'Recorded']] },
    lesson: { label: 'Type', def: 'video', items: [['video', 'Recording or video'], ['pdf', 'PDF'], ['image', 'Picture']] },
    account: { label: 'Panel', def: 'profile', items: [['profile', 'Profile'], ['subscription', 'Subscription'], ['payments', 'Payments'], ['security', 'Password and devices']] }
  }
  var NOTES = {
    flow: ['Flow map', '<p>The overview of the whole journey. Not a learner screen.</p><h3>What to check</h3><ul><li>Does every screen have a clear place in the journey?</li><li>Six destinations, one door each: the bar (4 links) or the avatar menu.</li></ul>'],
    login: ['F1 · Log in', '<p><code>/login</code> · replaces the version 12 sign-in.</p><h3>One job</h3><p>Get back in. <b>One filled button: Log in.</b></p><h3>Rules</h3><ul><li>Logged-out header only: logo and WhatsApp. No nav, so nothing competes with the form.</li><li>On success: <code>/dashboard</code>, or a safe <code>next</code> link. Sign up and the email-code step keep this card.</li><li>Phone: form first, full-width button, 44px+ fields.</li></ul>'],
    dashboard: ['F2 · Dashboard', '<p><code>/dashboard</code> · replaces "My learning". The default page after log in. Use the State buttons in the toolbar.</p><h3>One job</h3><p>Show the one next step. <b>One filled button</b> per state: Resume lesson · Watch the preview lesson · Join my batch now · Join the next batch · Send the screenshot on WhatsApp.</p><h3>Layout (4 blocks at most)</h3><ul><li><b>Learning:</b> Continue (sky) + Next live class · Your four months · Needs attention + Certificate.</li><li>The page never lists every lesson: that is Course material.</li><li>Before it starts / on the list / new / payment check keep the same top-of-page position, so the learner learns where to look.</li></ul><h3>Data</h3><p>Batch, enrolment and payment status from the existing dashboard code (plan/16 §12). Join class opens 10 minutes before. Never any other learner\'s numbers.</p><h3>Motion</h3><p>Bars fill and the four-month line draws when first seen. Countdown updates every minute. The "Checking" dot does not pulse. Reduced motion: final states.</p>'],
    material: ['F3 · Course material', '<p><code>/learn/ceap/material</code> · replaces the curriculum list.</p><h3>One job</h3><p>Find any lesson. <b>No filled button</b>: every row is a link.</p><h3>Layout</h3><ul><li>Months left, panel right (the same pattern as the home page program section). Tablet and phone: months become a row of 4.</li><li>Search and a type filter (All, Videos, Recordings, PDFs, Pictures) sit above the parts. The filter works in this mockup.</li><li>The part you are in is open, the rest are closed. Locked months say when they open.</li></ul><h3>Row</h3><p>Type icon · title · type and length · one status word: Done, Resume at 12:40, Not started.</p>'],
    live: ['F4 · Live classes', '<p><code>/learn/ceap/live</code> · two parts: Scheduled and Recorded (owner, 25 Nov).</p><h3>One job</h3><p>Next class, or re-watch one. <b>No filled button</b>: Join class is outline and only becomes active 10 minutes before. (If it were filled, it would fight "Resume lesson" on the dashboard.)</p><h3>Recorded</h3><ul><li>Uploaded recording: our player with notes. Teams link: opens in Teams, marked with the external-link icon.</li><li>Grouped by "This week" then month. Watched and Resume states match Course material.</li></ul>'],
    lesson: ['F5 · Lesson', '<p><code>/learn/ceap/[lessonId]</code> · one page for recording, video, PDF and picture. Use the Type buttons.</p><h3>One job</h3><p>Learn, and keep notes. <b>One filled button: Mark complete</b> (it becomes outline "Completed" after you click it).</p><h3>Layout</h3><ul><li>Left: viewer, title, your notes. Right: the lessons in this part, sticky. Tablet and phone: the list drops below the notes.</li><li>The "At 12:40 / On page 3 / Pin 3" chip shows exactly where the note will attach. Click a note\'s time to jump there.</li><li>Notes and bookmarks are private (staff cannot read them).</li></ul><h3>Motion</h3><p>Only what you start: the play button moves the scrubber. Note markers sit on the scrubber.</p>'],
    notes: ['F6 · My notes', '<p><code>/learn/notes</code></p><h3>One job</h3><p>Find a note again. <b>No filled button</b>; "Download as PDF" is outline.</p><h3>Layout</h3><ul><li>Search + type filter (All, Notes, Bookmarks, Highlights); both work in this mockup.</li><li>Grouped by lesson. Each note shows its time or page and links to that exact moment.</li></ul>'],
    progress: ['F7 · Progress and certificate', '<p><code>/progress</code> (and Certificates). Reached from the avatar menu, and from "See what is left" on the dashboard.</p><h3>One job</h3><p>Answer "how am I doing?". <b>One filled button: Resume lesson.</b></p><h3>Rules</h3><ul><li>Three counted numbers, month bars, the five certificate steps. Nothing else.</li><li>Pace is measured against lessons released to the batch, never against other learners.</li><li>The certificate requirements are a proposal: capstone and mock-interview records do not exist in the data yet.</li></ul>'],
    account: ['F8 · Account', '<p><code>/account</code>, <code>/account/subscription</code>, <code>/account/payments</code>, <code>/account/security</code>. Use the Panel buttons.</p><h3>One job per panel</h3><p>Profile: <b>Save changes</b>. Subscription: none (answers "do I have access?"). Payments: none. Password and devices: <b>Update password</b>.</p><h3>Rules</h3><ul><li>Reached only from the avatar menu. Four items, one at a time. On a phone they become a swipeable row.</li><li>Email is read only; certificate name locks once a certificate exists.</li><li>No self-service cancel or refund in v1 (plan/16 §7).</li></ul>']
  }
  var ORDER = ['flow', 'login', 'dashboard', 'material', 'live', 'lesson', 'notes', 'progress', 'account']
  var cur = { screen: 'flow', sub: null }

  function parse() {
    var h = (location.hash || '#flow').slice(1).split('/')
    var s = ORDER.indexOf(h[0]) > -1 ? h[0] : 'flow'
    var def = SUBS[s] ? SUBS[s].def : null
    var ok = SUBS[s] && SUBS[s].items.some(function (i) { return i[0] === h[1] })
    return { screen: s, sub: ok ? h[1] : def }
  }

  /* ---------- Render the current route ---------- */
  function render() {
    var r = parse(), prev = cur.screen
    cur = r
    $$('.scr').forEach(function (sec) { sec.hidden = sec.dataset.screen !== r.screen })
    var sec = $('#s-' + r.screen)

    // header: hidden on the login screen (it has its own), active link
    $('#hd').hidden = $('#linkrow').hidden = r.screen === 'login' || r.screen === 'flow'
    var navKey = r.screen === 'lesson' ? 'material' : r.screen
    $$('[data-nav]').forEach(function (a) { if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    closeMenu()

    // sub-views inside this screen
    if (r.sub) $$('[data-sub]', sec).forEach(function (el) { el.hidden = el.dataset.sub.split(' ').indexOf(r.sub) < 0 })
    $$('[data-livetab]').forEach(function (a) { a.setAttribute('aria-selected', String(a.dataset.livetab === r.sub)) })
    $$('[data-ac]').forEach(function (a) { if (a.dataset.ac === r.sub) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current') })
    if (r.screen === 'lesson') { updateWhere(); countNotes() }

    // toolbar
    $$('.tb [data-scr]').forEach(function (a) { if (a.dataset.scr === r.screen) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current') })
    var sg = $('#tb-sub')
    $$('a', sg).forEach(function (a) { a.remove() })
    if (SUBS[r.screen]) {
      sg.hidden = false
      $('#tb-sub-l').textContent = SUBS[r.screen].label
      SUBS[r.screen].items.forEach(function (i) {
        var a = document.createElement('a')
        a.href = '#' + r.screen + '/' + i[0]; a.textContent = i[1]
        if (i[0] === r.sub) a.setAttribute('aria-current', 'true')
        sg.appendChild(a)
      })
    } else sg.hidden = true

    // drawer
    var n = NOTES[r.screen]
    $('#notes-drawer').innerHTML = '<h2>' + n[0] + '</h2>' + n[1] + '<div class="ph"><b>Placeholders:</b> names, dates, lesson titles, amounts and note text are invented. Drawn thumbnails, PDF and picture are stand-ins.</div>'

    if (prev !== r.screen) window.scrollTo(0, 0)
    motionFor(sec)
    if (r.screen === 'dashboard') tickCountdowns()
  }

  /* ---------- Motion that has a job (guide 9): plays once when seen ---------- */
  var io = null
  function motionFor(sec) {
    var targets = $$('.bar, .mths, .steps', sec)
    var counts = $$('[data-count]', sec)
    if (!motion) return
    targets.forEach(function (t) { t.classList.remove('go') })
    if (io) io.disconnect()
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('go'); io.unobserve(e.target) } })
    }, { threshold: 0.1 })
    void sec.offsetWidth
    targets.forEach(function (t) { if (t.offsetParent !== null) io.observe(t) })
    counts.forEach(function (c) {
      if (c.offsetParent === null) return
      var end = +c.dataset.count, t0 = null
      function step(ts) { t0 = t0 || ts; var p = Math.min(1, (ts - t0) / 1100); c.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step) }
      c.textContent = '0'; requestAnimationFrame(step)
    })
  }

  /* ---------- Toolbar: width, notes drawer ---------- */
  $$('.tb [data-w]').forEach(function (b) {
    b.addEventListener('click', function () {
      frame.style.setProperty('--w', b.dataset.w + 'px')
      $$('.tb [data-w]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)) })
    })
  })
  $('#tb-notes').addEventListener('click', function () {
    var on = document.body.classList.toggle('show-notes'); this.setAttribute('aria-pressed', String(on))
  })

  /* ---------- Avatar menu ---------- */
  var me = $('#me'), menu = $('#menu')
  function closeMenu() { menu.hidden = true; me.setAttribute('aria-expanded', 'false') }
  me.addEventListener('click', function (e) { e.stopPropagation(); var open = menu.hidden; menu.hidden = !open; me.setAttribute('aria-expanded', String(open)) })
  document.addEventListener('click', function (e) { if (!menu.contains(e.target)) closeMenu() })
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMenu(); me.focus() } })

  /* ---------- Filters: material and notes ---------- */
  function filterList(opts) {
    var f = 'all', q = ''
    var tray = $(opts.tray), input = $(opts.input)
    function run() {
      var any = false
      $$(opts.items).forEach(function (el) {
        var show = (f === 'all' || el.dataset[opts.key] === f) && (!q || el.textContent.toLowerCase().indexOf(q) > -1)
        el.hidden = !show
      })
      $$(opts.groups).forEach(function (g) {
        var vis = $$(opts.items, g).some(function (el) { return !el.hidden })
        g.hidden = !vis; if (vis) any = true
        if (opts.open && vis && (f !== 'all' || q)) g.open = true
      })
      $(opts.empty).hidden = any
    }
    $$('button', tray).forEach(function (b) {
      b.addEventListener('click', function () {
        f = b.dataset.f
        $$('button', tray).forEach(function (x) { x.setAttribute('aria-selected', String(x === b)) })
        run()
      })
    })
    input.addEventListener('input', function () { q = input.value.trim().toLowerCase(); run() })
  }
  filterList({ tray: '#mf', input: '#mq', items: '#mparts .row', groups: '#mparts .part', empty: '#mempty', key: 'type', open: true })
  filterList({ tray: '#nf', input: '#nq', items: '#ngroups .nt', groups: '#ngroups [data-g]', empty: '#nempty', key: 'k' })

  /* ---------- Lesson: player, page buttons, notes ---------- */
  var t = 760, total = 1512, playing = false, timer = null
  var view = $('#vid'), scrub = $('#scrub')
  function fmt(s) { var m = Math.floor(s / 60), x = s % 60; return m + ':' + (x < 10 ? '0' : '') + x }
  function setT(v) {
    t = Math.max(0, Math.min(total, v))
    scrub.style.setProperty('--p', (t / total * 100).toFixed(1) + '%')
    scrub.setAttribute('aria-valuenow', t)
    $('#tcur').textContent = fmt(t)
    updateWhere()
  }
  function setPlay(on) {
    playing = on
    view.classList.toggle('playing', on)
    $('#pp use').setAttribute('href', on ? '#i-pause' : '#i-play')
    $('#pp').setAttribute('aria-label', on ? 'Pause' : 'Play')
    clearInterval(timer)
    if (on) timer = setInterval(function () { if (t >= total) return setPlay(false); setT(t + 1) }, 1000)
  }
  $('#pp').addEventListener('click', function () { setPlay(!playing) })
  $('#playbig').addEventListener('click', function () { setPlay(true) })
  scrub.addEventListener('click', function (e) { var r = scrub.getBoundingClientRect(); setT(Math.round((e.clientX - r.left) / r.width * total)) })
  scrub.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') setT(t + 10); if (e.key === 'ArrowLeft') setT(t - 10) })
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-t]'); if (a) { setT(+a.dataset.t) }
  })
  var page = 3
  function pageTo(n) { page = Math.max(1, Math.min(18, n)); $('#pgn').textContent = page; updateWhere() }
  $('#pg-prev').addEventListener('click', function () { pageTo(page - 1) })
  $('#pg-next').addEventListener('click', function () { pageTo(page + 1) })
  function whereText() { return cur.sub === 'pdf' ? 'On page ' + page : cur.sub === 'image' ? 'Pin 3' : 'At ' + fmt(t) }
  function updateWhere() {
    var w = $('#nwhere'); if (!w) return
    var s = cur.sub; if (!s) return
    // the three spans share one chip; show the text of the current type only
    var chip = w.parentNode
    $$('span[data-sub]', chip).forEach(function (el) { el.textContent = ''; })
    var show = $('span[data-sub="' + (s === 'video' ? 'video' : s) + '"]', chip)
    if (show) show.textContent = whereText()
  }
  function countNotes() {
    var n = $$('#nlist .nt').filter(function (li) { return !li.hidden }).length
    $('#ncount').textContent = '(' + n + ')'
  }
  function addNote(kind) {
    var body = $('#nbody'), text = body.value.trim() || (kind === 'bm' ? 'Bookmark' : '')
    if (!text) { body.focus(); return }
    var s = cur.sub, li = document.createElement('li')
    li.className = 'nt'; li.dataset.sub = s
    var lab = s === 'pdf' ? 'p. ' + page : s === 'image' ? 'Pin 3' : fmt(t)
    var ico = kind === 'bm' ? '<svg class="ico"><use href="#i-bm"/></svg>' : ''
    li.innerHTML = '<a class="at" href="#lesson/' + s + '"' + (s === 'video' ? ' data-t="' + t + '"' : '') + '>' + ico + lab + '</a><div></div><button class="more" type="button" aria-label="Note options"><svg class="ico fill"><use href="#i-more"/></svg></button>'
    var d = document.createElement('div'); var p = document.createElement('p'); p.textContent = text
    var dd = document.createElement('p'); dd.className = 'd'; dd.textContent = 'Just now'
    d.appendChild(p); d.appendChild(dd); li.replaceChild(d, li.children[1])
    $('#nlist').insertBefore(li, $('#nlist').firstChild)
    body.value = ''; countNotes()
  }
  $('#nsave').addEventListener('click', function () { addNote('note') })
  $('#bmbtn').addEventListener('click', function () { addNote('bm') })
  $('#done').addEventListener('click', function () {
    var b = this, on = !b.classList.contains('btn-line')
    b.classList.toggle('btn-line', on); b.textContent = on ? 'Completed' : 'Mark complete'; b.setAttribute('aria-pressed', String(on))
  })

  /* ---------- Class countdown (real time passing; minutes only) ---------- */
  var t0 = Date.now()
  function tickCountdowns() {
    var gone = Math.floor((Date.now() - t0) / 60000)
    $$('[data-cd]').forEach(function (el) {
      var left = Math.max(0, +el.dataset.cd - gone)
      el.textContent = Math.floor(left / 60) + 'h ' + (left % 60) + 'm'
    })
  }
  setInterval(tickCountdowns, 30000)

  window.addEventListener('hashchange', function () { setPlay(false); render() })
  render()
})()
