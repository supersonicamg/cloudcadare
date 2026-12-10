/* admin-v19: review toolbar, hash routing (#screen or #screen/sub), and the few moving parts. Not production code. */
(function () {
  'use strict'
  var $ = function (s, r) { return (r || document).querySelector(s) }
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }
  var app = $('#app'), frame = $('#frame')
  var motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!motion) app.classList.remove('anim')

  var SUBS = {
    home: { label: 'State', def: 'running', items: [['running', 'Running'], ['new', 'Just set up']] },
    students: { label: 'Tab', def: 'progress', items: [['progress', 'Progress'], ['insights', 'Insights'], ['classes', 'Classes'], ['access', 'Access'], ['emails', 'Email list'], ['certs', 'Certificates']] },
    student: { label: 'Student', def: 'priya', items: [['priya', 'Priya (active)'], ['rahul', 'Rahul (slipping)']] },
    course: { label: 'Tab', def: 'topics', items: [['topics', 'Topics'], ['details', 'Details'], ['price', 'Price']] },
    payments: { label: 'Tab', def: 'check', items: [['check', 'To check'], ['orders', 'Orders'], ['codes', 'Discount codes'], ['setup', 'How students pay']] },
    security: { label: 'State', def: 'on', items: [['on', 'On'], ['setup', 'Set up'], ['verify', 'Enter code']] }
  }
  var PH = '<div class="ph"><b>Placeholders:</b> every student, email, order, amount, date, count and percentage is invented. The receipt and QR are drawn stand-ins (the QR does not scan).</div>'
  var NOTES = {
    flow: ['Flow map', '<p>The overview of the whole admin. Not a staff screen.</p><h3>What to check</h3><ul><li>Five places, one bar. Is anything you use every day hard to find?</li><li>"Course" replaces "Lessons and videos" because there is one program. With two, it becomes "Courses" and shows a list first.</li><li>Staff roles still decide who sees what: a teacher may see only Course; an accountant only Payments. The bar shows each person only their places.</li></ul>'],
    home: ['Home', '<p><code>/admin</code> · replaces "What do you want to do?" (four big tiles) with the numbers and the list of what needs you.</p><h3>One job</h3><p>Show what needs you today. <b>No filled button</b>: every row is a link. In the "just set up" state the one filled button is "Give a student access".</p><h3>Data</h3><ul><li>Students with access, money this month, payments waiting: already on today\'s Home.</li><li><b>New:</b> "studied this week" and "gone quiet" come from <code>enrollments.last_activity_at</code> and <code>daily_activity</code>.</li><li>"6 students did not join" comes from <code>attendance_records</code>.</li></ul><h3>Why the four tiles went</h3><p>The bar already has Students, Course, Payments and Website. The tiles said it twice.</p>'],
    'students/progress': ['Students · Progress (new)', '<p><code>/admin/students</code></p><h3>One job</h3><p>See who is learning and who needs a message. <b>No filled button.</b> Download CSV is outline.</p><h3>Data (all collected today)</h3><ul><li><b>Topics done, studied:</b> <code>enrollments.lessons_completed</code>, <code>total_time_seconds</code>, written by <code>record_lesson_progress</code> on every 15-second video heartbeat.</li><li><b>Last active, status:</b> <code>enrollments.last_activity_at</code>; the existing view <code>v_enrollment_overview</code> already has <code>days_since_active</code>.</li><li><b>Classes:</b> <code>attendance_records</code>, written when a student presses Join.</li></ul><h3>Rules</h3><ul><li>Status is computed, never typed in: Active 0-6 days, Slipping 7-13, Inactive 14+, Not started. Thresholds are a proposal; owner to confirm.</li><li>"Topics done" is out of the topics released to the batch, so a student is not "behind" on a month that has not opened.</li><li>The WhatsApp button opens <code>wa.me</code> with a prefilled line. It needs the student\'s phone, which is collected at sign-up (<code>tenant_members</code> contact).</li><li>Reading is staff only: needs <code>report.view</code> or <code>progress.view</code>.</li></ul><h3>Try it</h3><p>The filters, search and sort work.</p>'],
    'students/insights': ['Students · Insights (new)', '<p><code>/admin/students/insights</code></p><h3>One job</h3><p>See how the whole batch is doing, and where it stops. <b>No filled button.</b></p><h3>Blocks</h3><ul><li><b>Students who studied each week:</b> distinct students per week in <code>daily_activity</code>.</li><li><b>Where students stop:</b> per topic, finished students over students sent it, from <code>lesson_progress</code>. Under 60% is amber.</li><li><b>Live classes:</b> joined over enrolled, per class.</li><li><b>Quizzes:</b> average score from <code>test_attempts</code>.</li></ul><h3>Not included on purpose</h3><ul><li><b>Weak topics from quiz questions.</b> Needs every question tagged with a topic; the tags are not filled in yet.</li><li><b>Time of day, devices.</b> Not asked for.</li></ul><h3>How built</h3><p>SQL views, refreshed by the existing cron (plan/06 M14). One page, no chart library needed: the bars are plain HTML. A warehouse is not needed at this size.</p>'],
    'students/classes': ['Students · Classes (new, needs a class screen)', '<p><code>/admin/students/classes</code></p><h3>One job</h3><p>See who came to each class. <b>One filled button: Add a class.</b></p><h3>Not built</h3><ul><li>There is <b>no admin screen to create or edit a live class yet</b> (classes exist in the database and the learner area shows them). "Add a class" is that missing screen: title, date, time, Teams link, batch. It still has to be mocked.</li><li>"Mark present" writes <code>attendance_records</code> with source <code>manual</code>.</li></ul><h3>Honest limit</h3><p>"Joined" means pressed Join. Teams does not tell us how long someone stayed unless we import its attendance report later.</p>'],
    'students/access': ['Students · Access', '<p><code>/admin/enrolments</code> · today\'s "Students with access", renamed.</p><h3>One job</h3><p>Open the course for someone, or take it away. <b>One filled button: Give access.</b></p><h3>Rules kept</h3><ul><li>Giving and removing access needs the second check (security code). The chip shows it is done.</li><li>"Remove access" asks once, inline. No pop-up.</li></ul>'],
    'students/emails': ['Students · Email list', '<p><code>/admin/learner-list</code> · today\'s "Approve emails in advance".</p><h3>One job</h3><p>Add the emails of people who already paid you. <b>One filled button: Add emails.</b></p><p>Rules unchanged: they join without paying again when they sign up with that email (plan/16 §12).</p>'],
    'students/certs': ['Students · Certificates', '<p><code>/admin/certificates</code> · moved under Students.</p><h3>One job</h3><p>See certificates and cancel one. <b>No filled button.</b> Cancelling asks for a reason, which the public check page shows.</p>'],
    student: ['One student (new)', '<p><code>/admin/students/[id]</code> · opens from any row. Use the Student buttons for an active and a slipping student.</p><h3>One job</h3><p>Understand one person, then message them. <b>One filled button: Message on WhatsApp</b>, filled only when the student is slipping or inactive; outline for an active student.</p><h3>Blocks</h3><ul><li>Five numbers; hours each week; by month; latest activity; live classes; quizzes; access.</li><li>Latest activity is <code>learning_events</code> (started, completed, submitted, joined), most recent first.</li></ul><h3>Privacy</h3><p>Notes, highlights and bookmarks are private to the student (<code>lesson_notes</code> policies). They are not shown here, and the page says so.</p>'],
    'course/topics': ['Course · Topics', '<p><code>/admin/courses/[id]</code> · today\'s curriculum editor, restyled.</p><h3>One job</h3><p>Add and order months, topics, videos. <b>One filled button: Upload videos.</b></p><h3>New on this screen</h3><p>Each topic row shows how many students finished it (<code>lesson_progress</code>), amber under 60%. The same list answers "what should I fix?" without opening Insights.</p><h3>Kept</h3><p>"Needs a look", "No video yet", locked months, the glance column (content count, price, website, hide).</p>'],
    'course/details': ['Course · Details', '<p><code>?tab=details</code> · same fields as today: name, description, free joining, certificate, topics in order.</p><p><b>One filled button: Save changes.</b> The toggles are real switches (today they are checkboxes).</p>'],
    'course/price': ['Course · Price', '<p><code>?tab=price</code> · changing the price needs the second check (the chip shows it is done).</p><p><b>One filled button: Save price.</b> "Stop selling" asks once, inline.</p>'],
    topic: ['Topic', '<p><code>/admin/courses/[id]/lessons/[lessonId]</code></p><h3>One job</h3><p>Edit one topic. <b>One filled button: Save topic.</b></p><h3>New</h3><p>"How students do with it": finished, average watched, and a small chart of where the others stopped, from <code>lesson_progress.last_position_seconds</code>. Here it shows ten students stopping in the same ten minutes, so the page suggests splitting a 52-minute video.</p><h3>Not built</h3><p>The "where they stopped" chart is an idea; the data is there but no query uses it yet.</p>'],
    'payments/check': ['Payments · To check', '<p><code>/admin/payments/upi</code></p><h3>One job</h3><p>Approve or send back each UPI payment. <b>One filled button: Approve payment</b>, which stays grey until both ticks are on (the two ticks and the second check are the rules of <code>approve_upi_payment</code>).</p><h3>Try it</h3><p>Click a row. Tick both boxes, then Approve. The number on Payments goes down.</p><h3>Rules kept</h3><ul><li>A student cannot approve their own order.</li><li>The course opens only at the full total; a part payment shows as "Partly paid".</li><li>Waiting over a day is marked Overdue.</li></ul><h3>Layout</h3><p>List left, review panel right (sticky). Tablet and phone: the panel drops under the list.</p>'],
    'payments/orders': ['Payments · Orders', '<p><code>/admin/orders</code> · latest 100. Open one for the detail and refunds.</p><p><b>No filled button.</b></p>'],
    'payments/codes': ['Payments · Discount codes', '<p><code>/admin/coupons</code></p><p><b>One filled button: Make code.</b> List left, form right.</p>'],
    'payments/setup': ['Payments · How students pay', '<p><code>/admin/payments</code></p><p><b>One filled button: Save payment settings.</b> UPI form (QR image, UPI ID, WhatsApp number, note). Razorpay is not connected; the page says what students see until then.</p>'],
    order: ['Order', '<p><code>/admin/orders/[id]</code></p><h3>One job</h3><p>Show what was bought and paid, and give a refund. <b>No filled button</b>: "Give refund" is outline because it is rare and cannot be undone. Needs the second check.</p>'],
    website: ['Website', '<p><code>/admin/branding</code></p><h3>One job</h3><p>Name and colours. <b>One filled button: Save changes.</b> The preview is drawn, not a live frame.</p><h3>To confirm</h3><p>The CloudCadre site now uses fixed ink + blue (guide §5, branding tokens still to set in the database). If colours should be locked for CloudCadre, this page can show only the name and description.</p>'],
    security: ['My security', '<p><code>/admin/security</code> and <code>/admin/mfa</code> · from the avatar menu, no longer a sidebar item.</p><h3>One job per state</h3><p>On: none (Enter my code now is outline). Set up: <b>Turn on</b>. Enter code: <b>Verify</b>. The six boxes are real inputs.</p>']
  }
  var ORDER = ['flow', 'home', 'students', 'student', 'course', 'topic', 'payments', 'order', 'website', 'security']
  var NAVOF = { student: 'students', topic: 'course', order: 'payments', home: 'home' }
  var cur = { screen: 'flow', sub: null }

  function parse() {
    var h = (location.hash || '#flow').slice(1).split('/')
    var s = ORDER.indexOf(h[0]) > -1 ? h[0] : 'flow'
    var def = SUBS[s] ? SUBS[s].def : null
    var ok = SUBS[s] && SUBS[s].items.some(function (i) { return i[0] === h[1] })
    return { screen: s, sub: ok ? h[1] : def }
  }

  function render() {
    var r = parse(), prev = cur.screen + '/' + cur.sub
    cur = r
    $$('.scr').forEach(function (sec) { sec.hidden = sec.dataset.screen !== r.screen })
    var sec = $('#s-' + r.screen)
    var navKey = NAVOF[r.screen] || r.screen
    $$('[data-nav]').forEach(function (a) { if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    closeMenu()
    if (r.sub) $$('[data-sub]', sec).forEach(function (el) { el.hidden = el.dataset.sub.split(' ').indexOf(r.sub) < 0 })
    $$('[data-tab]', sec).forEach(function (a) { if (a.dataset.tab === r.sub) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current') })
    if (r.screen === 'student') fillStudent(r.sub)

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

    var n = NOTES[r.screen + '/' + r.sub] || NOTES[r.screen]
    $('#notes-drawer').innerHTML = '<h2>' + n[0] + '</h2>' + n[1] + PH

    if (prev !== r.screen + '/' + r.sub && cur.screen !== prev.split('/')[0]) window.scrollTo(0, 0)
    motionFor(sec)
  }

  /* ---------- Motion that has a job (guide 9): bars grow once when seen, numbers count up ---------- */
  var io = null
  function revealAll(sec) { $$('.bar, .vbars', sec).forEach(function (t) { if (t.offsetParent !== null) t.classList.add('go') }) }
  function motionFor(sec) {
    var targets = $$('.bar, .vbars', sec)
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

  /* ---------- Toolbar, notes, avatar menu ---------- */
  $$('.tb [data-w]').forEach(function (b) {
    b.addEventListener('click', function () {
      frame.style.setProperty('--w', b.dataset.w + 'px')
      $$('.tb [data-w]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)) })
    })
  })
  $('#tb-notes').addEventListener('click', function () { var on = document.body.classList.toggle('show-notes'); this.setAttribute('aria-pressed', String(on)) })
  var me = $('#me'), menu = $('#menu')
  function closeMenu() { menu.hidden = true; me.setAttribute('aria-expanded', 'false') }
  me.addEventListener('click', function (e) { e.stopPropagation(); var open = menu.hidden; menu.hidden = !open; me.setAttribute('aria-expanded', String(open)) })
  document.addEventListener('click', function (e) { if (!menu.contains(e.target)) closeMenu() })
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMenu(); me.focus() } })

  /* ---------- Inline confirm (no pop-ups) and "mark present" ---------- */
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-confirm]')
    if (c) { c.hidden = true; var box = c.nextElementSibling; if (box) box.hidden = false; return }
    var x = e.target.closest('[data-cancel]')
    if (x) { var b = x.closest('.confirm'); b.hidden = true; if (b.previousElementSibling) b.previousElementSibling.hidden = false; return }
    var m = e.target.closest('[data-mark]')
    if (m) m.outerHTML = '<span class="chip ok">Present</span>'
  })

  /* ---------- Progress list: filter, search, sort ---------- */
  var plist = $('#plist'), pf = 'all', pq = ''
  function pRun() {
    var rows = $$('a.r', plist), any = false
    rows.forEach(function (r) {
      var show = (pf === 'all' || r.dataset.st === pf) && (!pq || r.dataset.name.toLowerCase().indexOf(pq) > -1)
      r.hidden = !show; if (show) any = true
    })
    $('#pempty').hidden = any
    revealAll($('#s-students'))
  }
  $$('#pf button').forEach(function (b) {
    b.addEventListener('click', function () { pf = b.dataset.f; $$('#pf button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)) }); pRun() })
  })
  $('#pq').addEventListener('input', function () { pq = this.value.trim().toLowerCase(); pRun() })
  $('#ps').addEventListener('change', function () {
    var k = this.value, rows = $$('a.r', plist)
    rows.sort(function (a, b) {
      if (k === 'name') return a.dataset.name.localeCompare(b.dataset.name)
      if (k === 'prog') return a.dataset.prog - b.dataset.prog
      return a.dataset.att - b.dataset.att
    }).forEach(function (r) { plist.appendChild(r) })
  })

  /* ---------- One student ---------- */
  var BAR = function (h, now) { return '<div class="b' + (now ? ' now' : '') + '" style="--i:' + 0 + '"><span>' + h + '</span><i style="--v:' + Math.max(2, Math.round(h / 4 * 93)) + '%"></i></div>' }
  var ev = function (cls, ico, t, s, when) { return '<li><span class="d ' + cls + '"><svg class="ico"><use href="#i-' + ico + '"/></svg></span><span>' + t + (s ? '<small>' + s + '</small>' : '') + '</span><time>' + when + '</time></li>' }
  var chipFor = { j: '<span class="chip ok">Joined</span>', l: '<span class="chip warn">Late</span>', a: '<span class="chip quiet">Away</span>' }
  var cls5 = [['Sat 5 Dec', 'Savings Plans in practice'], ['Wed 2 Dec', 'Tagging and allocation'], ['Sat 28 Nov', 'Reservations vs Savings Plans'], ['Wed 25 Nov', 'Reading the bill'], ['Sat 21 Nov', 'The FinOps framework']]
  var ST = {
    priya: { name: 'Priya Nair', av: 'PN', mail: 'priya.nair@example.com', first: 'Priya', wa: false,
      chip: '<span class="chip ok"><i></i>Active · studied today</span>', n: [31, 24, 38, 7, 78],
      hrs: [2.5, 3, 2.5, 2.5, 3, 2.5, 2.5, 2.5, 3], lead: 'Two to three hours every week since October.',
      months: [['1', 'Cloud foundations', 24, 24, 'done'], ['2', 'FinOps in practice', 7, 22, ''], ['3', 'Infrastructure as code', 0, 14, 'lock', 'Opens 7 Dec'], ['4', 'Containers and delivery', 0, 0, 'lock', 'Opens 4 Jan']],
      tl: [ev('ok', 'check', 'Finished the video “Cost allocation tags”', '', 'Today, 8:40 am'), ev('', 'cal', 'Joined “Savings Plans in practice” on time', '', 'Sat 5 Dec'), ev('', 'pdf', 'Opened “Tagging policy checklist”', 'PDF', 'Fri 4 Dec'), ev('ok', 'check', 'Scored 8 of 10 on Month 2 quiz 1', '', 'Thu 3 Dec')],
      att: ['j', 'j', 'l', 'j', 'a'], quiz: [['Month 1 quiz', '9 of 10'], ['Month 2 quiz 1', '8 of 10']] },
    rahul: { name: 'Rahul Deshmukh', av: 'RD', mail: 'rahul.d@example.com', first: 'Rahul', wa: true,
      chip: '<span class="chip warn"><i></i>Slipping · 11 days away</span>', n: [14, 10, 17, 4, 52],
      hrs: [1.5, 2.5, 2, 1.5, 1.2, 0.5, 0, 0.5, 0], lead: 'Nothing since 25 November, after two shorter weeks.',
      months: [['1', 'Cloud foundations', 14, 24, ''], ['2', 'FinOps in practice', 0, 22, ''], ['3', 'Infrastructure as code', 0, 14, 'lock', 'Opens 7 Dec'], ['4', 'Containers and delivery', 0, 0, 'lock', 'Opens 4 Jan']],
      tl: [ev('w', 'alert', 'Did not join “Savings Plans in practice”', '', 'Sat 5 Dec'), ev('w', 'alert', 'Did not join “Tagging and allocation”', '', 'Wed 2 Dec'), ev('w', 'alert', 'Stopped “Billing console tour” at 40%', 'Last time they studied', '25 Nov, 10:20 pm'), ev('w', 'cal', 'Joined “Reading the bill” 22 minutes late', '', '25 Nov, 7:52 pm'), ev('', 'check', 'Scored 5 of 10 on Month 1 quiz', '', '18 Nov')],
      att: ['a', 'a', 'a', 'l', 'j'], quiz: [['Month 1 quiz', '5 of 10'], ['Month 2 quiz 1', 'Not taken yet']] }
  }
  function fillStudent(k) {
    var s = ST[k]
    $('#sd-crumb').textContent = s.name; $('#sd-av').textContent = s.av; $('#sd-name').textContent = s.name; $('#sd-mail').textContent = s.mail
    $('#sd-chip').innerHTML = s.chip
    var wa = $('#sd-wa'); wa.className = 'btn' + (s.wa ? '' : ' btn-line'); $('#sd-wa-t').textContent = 'Message ' + s.first + ' on WhatsApp'
    ;['sd-n1', 'sd-n2', 'sd-n3', 'sd-n4', 'sd-n5'].forEach(function (id, i) { $('#' + id).textContent = s.n[i] })
    $('#sd-bars').innerHTML = s.hrs.map(function (h, i) { return BAR(h, i === 8).replace('--i:0', '--i:' + i) }).join('')
    $('#sd-chart-l').textContent = s.lead
    $('#sd-months').innerHTML = s.months.map(function (m) {
      var pct = m[3] ? Math.round(m[2] / m[3] * 100) : 0
      var state = m[4] || ''
      var v = state === 'lock' ? m[5] : (m[3] ? m[2] + ' of ' + m[3] + ' topics' : '')
      return '<div class="mo2 ' + state + '"><span class="k">' + (state === 'done' ? '<svg class="ico" style="stroke:#fff;stroke-width:2.6"><use href="#i-check"/></svg>' : m[0]) + '</span><b>Month ' + m[0] + ' · ' + m[1] + '</b><span class="v">' + v + '</span><div class="bar"><i style="--v:' + pct + '%"></i></div></div>'
    }).join('')
    $('#sd-tl').innerHTML = s.tl.join('')
    $('#sd-att').innerHTML = s.att.map(function (a, i) { return '<li><span><b>' + cls5[i][0] + '</b><small>' + cls5[i][1] + '</small></span>' + chipFor[a] + '</li>' }).join('')
    $('#sd-quiz').innerHTML = s.quiz.map(function (q) { return '<div><dt>' + q[0] + '</dt><dd>' + q[1] + '</dd></div>' }).join('')
  }

  /* ---------- Payments to check ---------- */
  var RV = {
    meera: { who: 'Meera Joshi', order: 'CC-10482', when: '2 hours ago', ref: '4182 9921 0033', by: 'Meera J', state: 'waiting', src: 'up' },
    aditya: { who: 'Aditya Kulkarni', order: 'CC-10481', when: 'yesterday, 6:50 am', ref: '4182 7710 5521', by: 'Aditya K', state: 'waiting', src: 'up' },
    farah: { who: 'Farah Khan', order: 'CC-10479', when: '30 minutes ago', ref: '', by: '', state: 'waiting', src: 'wa' },
    nikhil: { who: 'Nikhil Rao', order: 'CC-10470', when: '3 Dec, 3:40 pm', ref: '4182 5530 1187', by: 'Nikhil R', state: 'approved', src: 'up' },
    arjun: { who: 'Arjun Iyer', order: 'CC-10468', when: '3 Dec, 11:10 am', ref: '', by: '', state: 'approved', src: 'wa' },
    shalini: { who: 'Shalini Mehta', order: 'CC-10466', when: '2 Dec, 8:05 pm', ref: '4182 3302 9970', by: 'S Mehta', state: 'rejected', src: 'up' }
  }
  var waiting = 3, selKey = 'meera', uf = 'waiting'
  var ulist = $('#ulist')
  function setWaiting() { $$('[data-waiting]').forEach(function (e) { e.textContent = waiting; if (e.classList.contains('cnt')) e.hidden = waiting === 0 }) }
  function uRun() {
    $$('.sel-r', ulist).forEach(function (r) { r.hidden = !(uf === 'all' || r.dataset.state === uf) })
  }
  function pick(key) {
    selKey = key; var d = RV[key]
    $$('.sel-r', ulist).forEach(function (r) { r.setAttribute('aria-pressed', String(r.dataset.key === key)) })
    $('#rv-open').hidden = false; $('#rv-done').hidden = true
    $('#rv-who').textContent = d.who; $('#rv-order').textContent = d.order
    $('#rv-when').textContent = d.when; $('#rv-ref').textContent = d.ref; $('#rv-by').textContent = d.by
    var chip = $('#rv-chip')
    chip.className = 'chip ' + (d.state === 'waiting' ? 'warn' : d.state === 'approved' ? 'ok' : 'quiet')
    chip.innerHTML = '<i></i>' + (d.state === 'waiting' ? 'Waiting' : d.state === 'approved' ? 'Verified' : 'Sent back')
    $('#review .receipt').hidden = d.src === 'wa'
    $('#review .checks').hidden = d.src === 'wa' || d.state !== 'waiting'
    $('#review .form').hidden = d.state !== 'waiting'
    $('#rv-c1').checked = $('#rv-c2').checked = false; gate()
  }
  function gate() { $('#rv-ok').setAttribute('aria-disabled', String(!($('#rv-c1').checked && $('#rv-c2').checked))) }
  $('#rv-c1').addEventListener('change', gate); $('#rv-c2').addEventListener('change', gate)
  $$('.sel-r', ulist).forEach(function (r) { r.addEventListener('click', function () { pick(r.dataset.key) }) })
  $$('#uf button').forEach(function (b) {
    b.addEventListener('click', function () { uf = b.dataset.f; $$('#uf button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)) }); uRun() })
  })
  function finish(state) {
    var d = RV[selKey]; d.state = state
    var row = $('.sel-r[data-key="' + selKey + '"]', ulist); row.dataset.state = state
    $('.st-w', row).innerHTML = state === 'approved' ? '<span class="chip ok">Verified</span>' : '<span class="chip warn">Sent back</span>'
    waiting = Math.max(0, waiting - 1); setWaiting(); uRun()
    $('#rv-open').hidden = true; $('#rv-done').hidden = false
    var left = Object.keys(RV).filter(function (k) { return RV[k].state === 'waiting' })
    $('#rv-done-h').textContent = state === 'approved' ? 'Payment verified' : 'Sent back'
    $('#rv-done-p').textContent = state === 'approved' ? 'The course is open for ' + d.who + ', and they get an email.' : d.who + ' gets a message and can send a new proof.'
    $('#rv-next').hidden = !left.length
    if (!left.length) { $('#rv-done-h').textContent = 'All caught up'; $('#rv-done-p').textContent = 'No payment is waiting.' }
  }
  $('#rv-ok').addEventListener('click', function () { if (this.getAttribute('aria-disabled') !== 'true') finish('approved') })
  $('#rv-no').addEventListener('click', function () { finish('rejected') })
  $('#rv-next').addEventListener('click', function () {
    var k = Object.keys(RV).filter(function (x) { return RV[x].state === 'waiting' })[0]
    if (k) pick(k)
  })

  window.addEventListener('hashchange', render)
  render()
})()
