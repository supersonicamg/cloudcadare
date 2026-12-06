/* app-v17: review toolbar, hash routing (#screen or #screen/sub), and the few moving parts. Not production code. */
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
    topic: { label: 'Showing', def: 'video', items: [['video', 'Video'], ['pdf', 'PDF'], ['image', 'Picture']] },
    account: { label: 'Panel', def: 'profile', items: [['profile', 'Profile'], ['subscription', 'Subscription'], ['payments', 'Payments'], ['security', 'Password and devices']] }
  }
  var PH = '<div class="ph"><b>Placeholders:</b> names, dates, topic titles, counts, file names and note text are invented. Drawn thumbnails, PDF and picture are stand-ins.</div>'
  var NOTES = {
    flow: ['Flow map', `<p>The overview. Not a screen a learner sees.</p><h3>What changed from v16</h3><ul><li>The unit is the <b>topic</b>: one video plus its study material.</li><li>Every topic has a number (<b>2.5</b> = month 2, topic 5). It is shown, never stored: it comes from the month's position and the topic's position.</li><li>"Course material" became <b>Topics</b>; the lesson page became the <b>Topic</b> page.</li><li>Staff get two screens: Curriculum and Edit topic.</li></ul><h3>Where the plan is</h3><p><code>plan/18-topics-model-and-migration.md</code>: data model, migration, build order.</p>`],
    login: ['F1 · Log in', `<p><code>/login</code> · unchanged from v16.</p><h3>One job</h3><p>Get back in. <b>One filled button: Log in.</b></p>`],
    dashboard: ['F2 · Dashboard', `<p><code>/dashboard</code> · same states as v16 (use the State buttons). Wording moved from lessons and labs to topics.</p><h3>One job</h3><p>Show the one next step. <b>One filled button</b> per state: Resume topic 2.5 · Watch the preview topic · Join my batch now · Join the next batch · Send the screenshot on WhatsApp.</p><h3>What changed</h3><ul><li>Continue shows the <b>topic number</b>, its title, the video position and "1 of 5 study materials opened".</li><li>"Your four months" counts <b>topics</b> (4 of 11), not labs.</li><li>Hierarchy: the sky block is the only tinted surface; its title is 24/700, the button is the loudest thing.</li></ul><h3>Data</h3><p>Continue = the learner's most recent <code>lesson_progress</code> row (the topic). Materials opened = new <code>topic_item_views</code> (see plan/18).</p>`],
    topics: ['F3 · Topics', `<p><code>/learn/ceap/topics</code> · replaces <code>/learn/ceap/material</code> (which redirects).</p><h3>One job</h3><p>Find a topic, by number or by name. <b>No filled button</b>: every row is a link.</p><h3>Layout</h3><ul><li>Months left, panel right (like the home page). Tablet and phone: months become a row of 4.</li><li>The panel starts with the month title and a progress bar: the answer to "how far am I" comes before the list.</li><li>Filter by state (All, In progress, Not started, Done) and search. The search also takes a number like <b>2.7</b>. Both work in this mockup.</li></ul><h3>Row</h3><p><b>Number tile</b> (blue = where you are, green = done) · <b>title</b> (the loudest text) · <b>what is inside</b> in quiet meta text · one state. The row replaces three or four v16 rows.</p><h3>Data</h3><p>One query: topics of a section with a count of items per kind. The number is <code>section.position || '.' || lesson.position</code>.</p>`],
    topic: ['F4 · Topic', `<p><code>/learn/ceap/[topicId]</code> · same route and same id as the old lesson page, so notes, progress and bookmarks keep working. Use the <b>Showing</b> buttons, or click an item under "In this topic".</p><h3>One job</h3><p>Study one topic. <b>One filled button: Mark topic complete</b>; after you click it, it becomes "Next topic 2.6" (still the only filled button).</p><h3>Order of the page</h3><ul><li><b>Header:</b> number tile, title, one line of meta, the button.</li><li><b>Viewer:</b> the video, or whichever study material you opened. Notes attach to what is on screen.</li><li><b>In this topic:</b> the video first (with its progress), then <b>Study material</b>: PDFs, pictures, a class recording, a lab. Each shows Opened or Not opened. The one in the viewer says Viewing.</li><li><b>Your notes:</b> all notes of the topic, whatever they were written on. The chip says where: "Video 12:40", "PDF p. 3", "Picture pin 2". Click it to jump there.</li><li><b>Month list</b> (sticky, right): all topics of the month by number, previous and next at the bottom. On tablet and phone it sits at the end.</li></ul><h3>Done rule</h3><p>Default: the video reaches 90%. Study material is recommended, never required. Staff can change it per topic (S2).</p><h3>Data</h3><p>Video = <code>lessons.media_asset_id</code>. Study material = <code>lesson_resources</code> rows (extended). Progress = <code>lesson_progress</code> as today. Materials opened = <code>topic_item_views</code>. A note carries an optional <code>resource_id</code>.</p>`],
    live: ['F5 · Live classes', `<p><code>/learn/ceap/live</code> · two parts: Scheduled and Recorded.</p><h3>One job</h3><p>Next class, or re-watch one. <b>No filled button.</b></p><h3>What changed</h3><ul><li>Every recording shows the <b>topic it belongs to</b> (Topic 2.3) and opens that topic's page.</li><li>The same recording also appears under that topic's study material, so nobody has to know where to look.</li></ul><h3>Data</h3><p><code>live_sessions.lesson_id</code> already exists. It now points at the topic. Staff attach a recording to a topic in S2.</p>`],
    notes: ['F6 · Notes', `<p><code>/learn/notes</code></p><h3>One job</h3><p>Find a note again. <b>No filled button</b>.</p><h3>What changed</h3><ul><li>Grouped by <b>topic</b>, with its number. v16 grouped by file, so one idea was spread over three groups.</li><li>Each note's chip says where it was written: Video 18:03, PDF p. 3, Picture pin 2.</li></ul><h3>Data</h3><p><code>lesson_notes</code> gains a nullable <code>resource_id</code> (which PDF or picture). Existing notes keep their <code>lesson_id</code>; the migration moves them to the topic their old lesson was folded into.</p>`],
    progress: ['F7 · Progress and certificate', `<p><code>/progress</code> · from the avatar menu.</p><h3>One job</h3><p>Answer "how am I doing?". <b>One filled button: Resume topic 2.5.</b></p><h3>What changed</h3><ul><li>The first number counts <b>topics done</b> (16 of 46). It used to mix videos, PDFs and pictures.</li><li>Month bars read "4 of 11 topics".</li></ul>`],
    account: ['F8 · Account', `<p><code>/account/*</code> · unchanged from v16. Use the Panel buttons.</p>`],
    curriculum: ['S1 · Curriculum (staff)', `<p><code>/admin/courses/[id]</code> · the curriculum part of the course editor, redrawn.</p><h3>One job</h3><p>Put the month's topics in order and see which are ready. <b>One filled button: Add topic.</b></p><h3>Layout</h3><ul><li>Months left (with draft counts), the month's topics right, one row per topic: handle, number, title, what is inside, status, Edit.</li><li>Drag a row by its handle: numbers update at once. A row with no video says so in plain ink, not in a warning colour.</li><li><b>Upload videos in bulk</b> makes one draft topic per file, named from the file (the bulk upload that exists today, now per topic).</li><li>The sky banner shows once after the migration: old loose PDFs and pictures were folded into the topic before them; 3 topics need a look.</li></ul><h3>Data</h3><p>Reorder = update <code>lessons.position</code> in one call (renumbers by itself). Status = <code>is_published</code>.</p>`],
    edit: ['S2 · Edit topic (staff)', `<p><code>/admin/courses/[id]/topics/[topicId]</code> · replaces the lesson editor.</p><h3>One job</h3><p>Make one topic complete. <b>One filled button: Save changes</b> (on a draft it reads <b>Publish topic</b>).</p><h3>Order of the form</h3><ul><li><b>Topic:</b> title, one line for the list, month. The number is read only.</li><li><b>Video:</b> upload, a file already on the video server, or a Teams recording link (the three sources that exist today).</li><li><b>Study material:</b> a list in the order learners see it. Each row: title, kind, size, "Download" switch (PDFs and pictures only), remove. Add a PDF, picture, reading, link, lab or class recording. Drop files on the dashed area to add many.</li></ul><h3>Side panel</h3><p>Free preview · when the topic counts as done · when it opens. Defaults: no preview, video watched to 90%, with its month.</p><h3>Data</h3><p>Maps to <code>lessons</code> (title, summary, media, completion_rule, unlock_rule, is_preview) and <code>lesson_resources</code> (kind, title, position, allow_download).</p>`],
    type: ['T1 · Type scale and surfaces', `<p>A proposal for the learner and staff part of the guide (§15 recipes). Not a screen to build.</p><h3>Why</h3><p>In v16 the title, the row title, the body text and the lead were 38, 24, 18, 17, 16.5, 16 and 15 px. Close sizes read as one flat grey mass.</p><h3>The fix</h3><ul><li><b>Six levels</b> with big jumps: 44, 24, 18, 16, 14, 13. Weight and colour do the rest: ink for titles, body colour for sentences, muted only for meta.</li><li><b>Three surfaces:</b> paper (the page), white panel (a group), sky (the one thing to do now, one per screen).</li><li><b>Flatten:</b> rows sit straight in the panel, no box around each row. Boxes are for groups.</li><li><b>Rhythm:</b> 8, 16, 24, 40, 64. Closer means related.</li></ul><p>Figtree 400/600/700 stays. Nothing from the banned list (§2) was added.</p>`]
  }
  var ORDER = ['flow', 'login', 'dashboard', 'topics', 'topic', 'live', 'notes', 'progress', 'account', 'curriculum', 'edit', 'type']
  var STAFF = ['curriculum', 'edit']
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
    var staff = STAFF.indexOf(r.screen) > -1, bare = r.screen === 'login' || r.screen === 'flow' || r.screen === 'type'
    $('#hd').hidden = $('#linkrow').hidden = bare || staff
    $('#hs').hidden = $('#linkrow-s').hidden = !staff
    $$('[data-snav]').forEach(function (a) { if (a.dataset.snav === 'curriculum') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    var navKey = r.screen === 'topic' ? 'topics' : r.screen
    $$('[data-nav]').forEach(function (a) { if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    closeMenu()

    // sub-views inside this screen
    if (r.sub) $$('[data-sub]', sec).forEach(function (el) { el.hidden = el.dataset.sub.split(' ').indexOf(r.sub) < 0 })
    $$('[data-livetab]').forEach(function (a) { a.setAttribute('aria-selected', String(a.dataset.livetab === r.sub)) })
    $$('[data-ac]').forEach(function (a) { if (a.dataset.ac === r.sub) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current') })
    if (r.screen === 'topic') {
      $$('.mat').forEach(function (a) { a.setAttribute('aria-current', String(a.dataset.m === r.sub)) })
      updateWhere(); countNotes()
    }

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
    $('#notes-drawer').innerHTML = '<h2>' + n[0] + '</h2>' + n[1] + PH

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
      var gs = $$(opts.groups)
      gs.forEach(function (g) {
        var vis = $$(opts.items, g).some(function (el) { return !el.hidden })
        g.hidden = !vis; if (vis) any = true
        if (opts.open && vis && (f !== 'all' || q)) g.open = true
      })
      if (!gs.length) any = $$(opts.items).some(function (el) { return !el.hidden })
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
  filterList({ tray: '#mf', input: '#mq', items: '#mparts > li', groups: '#none', empty: '#mempty', key: 'st' })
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
  function whereText() { return cur.sub === 'pdf' ? 'PDF p. ' + page : cur.sub === 'image' ? 'Picture pin 3' : 'Video ' + fmt(t) }
  function updateWhere() {
    var w = $('#nwhere'); if (w) w.textContent = whereText()
  }
  function countNotes() {
    var n = $$('#nlist .nt').length
    $('#ncount').textContent = n
  }
  function addNote(kind) {
    var body = $('#nbody'), text = body.value.trim() || (kind === 'bm' ? 'Bookmark' : '')
    if (!text) { body.focus(); return }
    var s = cur.sub, li = document.createElement('li')
    li.className = 'nt'
    var ico = kind === 'bm' ? '<svg class="ico"><use href="#i-bm"/></svg>' : ''
    li.innerHTML = '<a class="at" href="#topic/' + s + '"' + (s === 'video' ? ' data-t="' + t + '"' : '') + '>' + ico + whereText() + '</a><div></div><button class="more" type="button" aria-label="Note options"><svg class="ico fill"><use href="#i-more"/></svg></button>'
    var d = document.createElement('div'); var p = document.createElement('p'); p.textContent = text
    var dd = document.createElement('p'); dd.className = 'd'; dd.textContent = 'Just now'
    d.appendChild(p); d.appendChild(dd); li.replaceChild(d, li.children[1])
    $('#nlist').insertBefore(li, $('#nlist').firstChild)
    body.value = ''; countNotes()
  }
  $('#nsave').addEventListener('click', function () { addNote('note') })
  $('#bmbtn').addEventListener('click', function () { addNote('bm') })

  /* Mark topic complete -> becomes "Next topic 2.6" (still the only filled button); a second click goes on */
  var finished = false
  $('#done').addEventListener('click', function () {
    var b = this
    if (!finished) {
      finished = true
      b.textContent = 'Next topic 2.6'
      $('#tno-h').classList.remove('cur'); $('#tno-h').classList.add('done')
      var cu = $('.tl a.cur'); if (cu) { cu.classList.remove('cur'); cu.classList.add('done'); cu.removeAttribute('aria-current') }
    } else { finished = false; b.textContent = 'Mark topic complete'; $('#tno-h').classList.remove('done'); $('#tno-h').classList.add('cur'); location.hash = '#topics' }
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
