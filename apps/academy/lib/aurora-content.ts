import type { AboutContent, HomeContent, NavItem, SiteContent } from '@educore/ui/theme'

// Copy for the `aurora` theme (CloudCadre). It stands in for CMS blocks (plan/05 §4) until the block
// editor exists; each key maps to one block type. The design rules are in plan/15-design-and-ux-guide.md (version 13)
// and the reference build is plan/mockups/home-v15.html (hero "1 · Four months"). CloudCadre sells one program for now: CEAP.
//
// PLACEHOLDER DATA. Everything marked INVENTED below came from the design mockup and is NOT real. The full list
// is plan/15 §17. Showing invented figures, people or placements to the public is misleading advertising, so
// replace or delete each of them before the site goes live:
//   - the batch: date "12 Jan". Class times (Sat and Sun 11 am to 2 pm), weekday practice (10 am to 5 pm) and the first instalment (Rs 80,000) came from the owner
//   - the program: month split, topics and lab counts (12 / 8 / 14 / "34 labs"), the cloud bill in the month 2 drawing
//   - the labs: titles, minutes and what their terminals print
//   - the FAQ answer about other courses
//   - images: every photo except the placements is a stock photo (Unsplash) that stands in for CloudCadre's own
// A section left out of this object is simply not rendered. The WhatsApp number and phone are never written here:
// they come from the academy's contact settings, and every WhatsApp control disappears when there is none.

// stock placeholder: Unsplash id → URL
const photo = (id: string, w: number, extra = '') => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}${extra}&q=75`

// The real placement photos live on the old site's Cloudinary account. The transform makes it send a small, modern-format
// square crop on the face. Move them to the academy's own storage before the old site goes.
const cld = (path: string) => `https://res.cloudinary.com/dqw5bkqgz/image/upload/f_auto,q_auto,w_480,h_480,c_fill,g_face/${path}.jpg`

// Employer logos in apps/academy/public/cloudcadre/logos/ (SVG, cropped to the mark). Sources: Infosys and Zensar from
// Simple Icons (CC0), Capgemini, Amdocs, ZS, HCLTech and Persistent from Wikimedia Commons. They are trademarks of their
// owners, shown only to say where learners work (the footer disclaimer covers this). NOT yet available, so the name is
// shown as text: NICE, Cencora, Truetech, Fabutech, SA Technologies. Add each one's official SVG to that folder and a
// `logo: logo('<file>')` here. (Do not use scraped favicons: they are blurry and do not match the wordmarks.)
const logo = (file: string) => `/cloudcadre/logos/${file}.svg`

// Order of the sections on the home page (plan/15 §4): program, labs, learners, then the pages of their own. About takes the
// slot FAQ had (the FAQ is still on the home page and in the footer), which keeps the phone link row at five short tabs.
export const auroraNav: NavItem[] = [
  { label: 'Program', href: '/#program' },
  { label: 'Labs', href: '/#labs' },
  { label: 'Learners', href: '/#learners' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'About', href: '/about' },
]

export const auroraSite: SiteContent = {
  footerColumns: [
    { title: 'Program', links: [
      { label: 'The 4 months', href: '/#program' },
      { label: 'Labs', href: '/#labs' },
      { label: 'Learners', href: '/#learners' },
      { label: 'Pricing', href: '/pricing' },
    ] },
    { title: 'Company', links: [
      { label: 'About us', href: '/about' },
      { label: 'Our story', href: '/about#story' },
      { label: 'People', href: '/about#people' },
      { label: 'Companies', href: '/about#clients' },
    ] },
    { title: 'Help', links: [
      { label: 'FAQ', href: '/#faq' },
      { label: 'Verify a certificate', href: '/verify' },
    ] },
  ],
  // stock placeholder
  authArt: { image: { src: photo('1531482615713-2afd69097998', 900), alt: 'Learners working through a cloud lab together' }, tag: 'Taught by working engineers' },
  // The poster carries the 12 Jan date, the weekend class time and the first instalment, the same values as the pricing page. Redo both together.
  coursePosters: { ceap: { src: '/cloudcadre/ceap-poster.webp', alt: 'CloudCadre Elite Architect Program: become a cloud architect in 4 months. Next batch 12 Jan, weekend classes 11 am to 2 pm, first instalment Rs 80,000.' } },
  // CEAP's price in the database is the first instalment, not the whole fee (owner, 26 Nov 2026).
  courseInstalments: ['ceap'],
  disclaimer: 'AWS, Azure, Google Cloud, Kubernetes and other marks belong to their owners.',
}

export const auroraHome: HomeContent = {
  hero: {
    headline: 'Become a cloud engineer in 4 months.',
    lead: 'One program, live online. Learn AWS, Azure, Google Cloud, FinOps and DevOps, build each of them in real labs, and finish with a capstone and mock interviews.',
    // Used by sign-up. The batch date and the fee are on /pricing only (owner, 5 Dec 2026).
    facts: [
      { label: 'Weekend classes', value: '11 am–2 pm' },
    ],
    // The button goes to the pricing page, so the visitor sees the date and the price before paying.
    primaryCta: { label: 'Join the program', href: '/pricing' },
    more: { label: 'See the 4 months', href: '#program' },
  },
  // STOCK placeholder beside the sign in and sign up forms. Replace with a real photo of a CloudCadre lab or class (plan/15 §12).
  authPhoto: { src: photo('1522071820081-009f0129c71c', 1400), alt: 'Learners working through a lab together' },

  // syllabusHref: set to the syllabus PDF to show "Full syllabus (PDF)" instead of the link to the program page.

  // INVENTED: the lab count (34) follows the invented month split below.
  numbers: {
    items: [
      { value: 4, label: 'months, live online', href: '#program' },
      { value: 34, label: 'labs a mentor checks', href: '#labs' },
      { value: 8, label: 'tools on the job ads', href: '#tools' },
      { value: 1, label: 'capstone you defend', href: '#month-4' },
      { value: 2, label: 'mock interviews', href: '#month-4' },
    ],
    toolsTitle: 'Tools you’ll use',
    tools: [
      { topic: 'aws', month: 1 }, { topic: 'azure', month: 1 }, { topic: 'gcp', month: 1 }, { topic: 'finops', month: 2 },
      { topic: 'terraform', month: 3 }, { topic: 'docker', month: 3 }, { topic: 'kubernetes', month: 3 }, { topic: 'cicd', month: 3 },
    ],
  },

  // INVENTED syllabus split: check the months, titles, modules, lab counts and the bill against the real CEAP syllabus.
  program: {
    title: 'The program, month by month',
    lead: 'CEAP, the CloudCadre Elite Architect Program. Every month ends with something you built.',
    // The course's own page: its modules, lessons and free previews.
    outline: { label: 'See the full outline', href: '/courses/ceap' },
    months: [
      { n: 1, short: 'Three clouds', title: 'One app on three clouds', labs: 12, project: 'One web app running on AWS, Azure and Google Cloud', drawing: { kind: 'clouds' }, modules: [
        { topic: 'aws', title: 'AWS core: servers, storage, users, networks', note: '5 labs' },
        { topic: 'azure', title: 'Azure core services', note: '4 labs' },
        { topic: 'gcp', title: 'Google Cloud basics', note: '3 labs' },
      ] },
      { n: 2, short: 'FinOps', title: 'A smaller cloud bill', labs: 8, project: 'A cost review of a real bill, with the saving in rupees',
        drawing: { kind: 'bill', title: 'Team “web”, monthly bill', total: 184000, cuts: [{ label: 'web-2 · idle server', amount: 38000 }, { label: 'db-old · unused database', amount: 21500 }] },
        modules: [
          { topic: 'aws', title: 'How a cloud bill is made', note: '2 labs' },
          { topic: 'finops', title: 'Find the waste: idle, oversized, untagged', note: '3 labs' },
          { topic: 'azure', title: 'Azure cost management', note: '1 lab' },
          { topic: 'finops', title: 'Budgets, savings plans and reports', note: '2 labs' },
        ] },
      { n: 3, short: 'DevOps', title: 'Code to Kubernetes', labs: 14, project: 'A pipeline that takes code all the way to Kubernetes', drawing: { kind: 'pipeline' }, modules: [
        { topic: 'terraform', title: 'Terraform: build cloud with code', note: '4 labs' },
        { topic: 'docker', title: 'Docker: package the app', note: '3 labs' },
        { topic: 'cicd', title: 'CI/CD: ship on every push', note: '3 labs' },
        { topic: 'kubernetes', title: 'Kubernetes: run it at scale', note: '4 labs' },
      ] },
      { n: 4, short: 'Capstone', title: 'Design it, defend it', labs: 0, project: 'A capstone you defend, then two mock interviews',
        drawing: { kind: 'review', checks: ['Capstone designed', 'Defended to a panel', 'Mock interview 1', 'Mock interview 2', 'CV and LinkedIn reviewed'], done: 'Ready for interviews' },
        modules: [
          { topic: 'capstone', title: 'Design a system for a real brief', note: 'capstone' },
          { topic: 'panel', title: 'Defend it to a panel' },
          { topic: 'interview', title: 'Two mock interviews' },
          { topic: 'cv', title: 'CV and LinkedIn review' },
        ] },
    ],
  },

  // Says how, never when: there is no timetable on the home page (owner, 5 Dec 2026).
  how: {
    title: 'How you learn',
    lead: 'The same four steps for every topic, from your first AWS server to the capstone.',
    steps: [
      { icon: 'live', title: 'Learn it live', text: 'A working engineer teaches the topic in a live online class. Ask as you go.', link: { label: 'See the 4 months', href: '#program' } },
      { icon: 'lab', title: 'Build it in a lab', text: 'You do it yourself in a real cloud account, with a clear task to finish.', link: { label: 'See the labs', href: '#labs' } },
      { icon: 'check', title: 'Get it checked', text: 'A mentor reviews your lab and tells you what to fix before you move on.', link: { label: 'See what you defend', href: '#month-4' } },
      { icon: 'replay', title: 'Rewatch any time', text: 'Every class is recorded and up the same night, in short parts you can find.', link: { label: 'Open your classes', href: '/dashboard' } },
    ],
  },

  // INVENTED lab titles, minutes and terminal output.
  labs: {
    title: 'Practise in real cloud labs',
    lead: 'A real account, a clear task, and a mentor who checks it. 34 of them over the four months.',
    items: [
      { topic: 'aws', title: 'Launch a web server on EC2', month: 1, minutes: 25, note: 'A mentor checks it', screen: [{ kind: 'cmd', text: 'aws ec2 run-instances \\' }, { kind: 'out', text: '  --image-id ami-0f5e… --count 1' }, { kind: 'ok', text: '✓ i-04ab… running' }] },
      { topic: 'finops', title: 'Find idle servers in a real bill', month: 2, minutes: 30, note: 'A mentor checks it', screen: [{ kind: 'cmd', text: 'cost-report --idle' }, { kind: 'out', text: 'web-2   CPU 4%   ₹38,000/mo' }, { kind: 'ok', text: '✓ 2 idle servers found' }] },
      { topic: 'terraform', title: 'Write your first Terraform module', month: 3, minutes: 40, note: 'A mentor checks it', screen: [{ kind: 'cmd', text: 'terraform plan' }, { kind: 'out', text: '+ module.vpc.aws_subnet.a' }, { kind: 'ok', text: '✓ Plan: 6 to add' }] },
      { topic: 'kubernetes', title: 'Deploy and scale an app', month: 3, minutes: 45, note: 'A mentor checks it', screen: [{ kind: 'cmd', text: 'kubectl scale deploy web \\' }, { kind: 'out', text: '  --replicas=4' }, { kind: 'ok', text: '✓ 4/4 pods ready' }] },
    ],
  },

  // REAL placements, taken from the old CloudCadre website's "partners" list (2026-11-25). Before launch confirm with each
  // learner that they agree to be shown, and check the photos:
  //  - every photo has a small sparkle mark in its bottom-right corner (it looks like an AI photo tool's mark), and
  //    Shubham Kulkarni's photo shows three people. plan/15 §12 allows real photos of real people only.
  //  - the old list gives two job titles for Prasad Suryawanshi and Atish Sonwane; the `role` field is used here.
  // Packages are the "Lacs / lakhs" from the old text (CTC, in lakhs per year). The stats are counted from this list only
  // (no "average", because 15 hand-picked stories would flatter it). "12 companies" counts HCL Technologies and HCLTech once.
  placements: {
    title: 'Where our learners work now',
    stats: [
      { value: 15, label: 'learners placed' }, { value: 12, label: 'companies' }, { value: 29, prefix: '₹', suffix: ' LPA', label: 'highest package' },
    ],
    footnote: 'Packages are CTC per year, as shared by each learner.',
    items: [
      { name: 'Priyanka Dhavle', photo: cld('v1779775797/finops/partners/pkws9p6zmrfb1wmzdn9e'), lpa: '27', now: 'AWS DevOps Engineer', company: 'Capgemini', logo: logo('capgemini') },
      { name: 'Lalit Borse', photo: cld('v1779777581/finops/partners/pqtkm6wpsvd8zdjysg4t'), lpa: '29', now: 'Technical Specialist, Cloud and FinOps', company: 'Zensar', logo: logo('zensar') },
      { name: 'Atish Sonwane', photo: cld('v1779778117/finops/partners/ipu40he74efuwwiocpzu'), lpa: '20', now: 'Senior Cloud Engineer, FinOps', company: 'Persistent Systems', logo: logo('persistent') },
      { name: 'Rupali Janapure', photo: cld('v1779775550/finops/partners/vdycpmti6ndbv4fnnlck'), lpa: '12', now: 'Cloud FinOps Specialist', company: 'Amdocs', logo: logo('amdocs') },
      { name: 'Swapnil Khandare', photo: cld('v1779696875/finops/partners/wq8vsntaol8qea1jijb8'), lpa: '17', now: 'Cloud Engineer', company: 'Infosys', logo: logo('infosys') },
      { name: 'Abhilesh Jadhao', photo: cld('v1779777941/finops/partners/xeqthvtjcqo4pbk4tcgm'), lpa: '19', now: 'Project Manager, Cloud and DC', company: 'Fabutech' },
      { name: 'Prashant Jawalkar', photo: cld('v1779775977/finops/partners/rxb2j3nfydwzcsvchi6s'), lpa: '18', now: 'Cloud FinOps Engineer', company: 'Infosys', logo: logo('infosys') },
      { name: 'Prakash Gulbhele', photo: cld('v1779776432/finops/partners/blck4mtyzs7rujlbor7y'), lpa: '16', now: 'AWS FinOps Engineer', company: 'Truetech' },
      { name: 'Shubham Kulkarni', photo: cld('v1779774796/finops/partners/eoctu1xlij4zjufqy010'), lpa: '14', now: 'Cloud Engineer', company: 'Infosys', logo: logo('infosys') },
      { name: 'Ashish Kumbhojkar', photo: cld('v1779696513/finops/partners/bmphc8rteevycsbqc1i7'), lpa: '14', now: 'Cloud FinOps Engineer', company: 'Cencora' },
      { name: 'Ninand Bhoir', photo: cld('v1779776610/finops/partners/bq3rw6vjqcokhwvaz50s'), lpa: '13', now: 'AWS Developer', company: 'SA Technologies' },
      { name: 'Mayuri Fate', photo: cld('v1779777079/finops/partners/d9hfe13d8rrbe1j1okef'), lpa: '13', now: 'Cloud Engineer', company: 'HCLTech', logo: logo('hcltech') },
      { name: 'Prasad Suryawanshi', photo: cld('v1779776202/finops/partners/lbotu68t8kupfwqwrjyh'), lpa: '12.5', now: 'Cloud FinOps Admin', company: 'ZS Associates', logo: logo('zs') },
      { name: 'Shrinath Gaikwad', photo: cld('v1779775162/finops/partners/inih6zmlzkcrvwmq7jqy'), lpa: '8', now: 'DevOps Engineer', company: 'HCL Technologies', logo: logo('hcltech') },
      { name: 'Monika Singh', photo: cld('v1779776907/finops/partners/ot1kjhdy0fjn8cym60q6'), lpa: '27', now: 'Senior Program Manager, AWS and Cloud', company: 'NICE' },
    ],
  },

  end: {
    title: 'Ready for the four months?',
    lead: 'Live classes, real labs and a mentor who checks your work, start to finish.',
    askLabel: 'Ask a question first',
  },

  // Shown on /pricing. The batch date is INVENTED: confirm it with the owner. The class times, practice hours and first instalment are theirs.
  batch: {
    title: 'Pricing',
    date: '12 Jan', // INVENTED date
    month: 'January 2027',
    day: '12',
    length: '4 months, live online',
    week: [
      { day: 'Mon', kind: 'lab', time: ['10 am', '5 pm'] },
      { day: 'Tue', kind: 'lab', time: ['10 am', '5 pm'] },
      { day: 'Wed', kind: 'lab', time: ['10 am', '5 pm'] },
      { day: 'Thu', kind: 'lab', time: ['10 am', '5 pm'] },
      { day: 'Fri', kind: 'lab', time: ['10 am', '5 pm'] },
      { day: 'Sat', kind: 'class', time: ['11 am', '2 pm'] },
      { day: 'Sun', kind: 'class', time: ['11 am', '2 pm'] },
    ],
    fee: { title: 'Start with', amount: '₹80,000', per: 'first instalment', alt: 'UPI, card, net banking' },
    // /courses until the program page exists (plan/15 §15).
    join: { label: 'Join the 12 Jan batch', href: '/courses' },
    faqTitle: 'Questions about paying',
    faq: [
      { question: 'Do I pay the whole fee at once?', answer: 'No. You start with a first instalment of ₹80,000. Ask a counsellor about the later instalments.' },
    ],
    bar: { title: '4 months, live online', line: 'One program: CEAP', label: 'Join program' },
  },

  talk: {
    faqTitle: 'Questions before you join',
    faqLead: 'A real person answers on WhatsApp.',
    whatsappMessage: 'Hi! I have a question about CEAP.',
    // Check each answer against CloudCadre's real policies before launch (recordings, labs, exam fees).
    faq: [
      { question: 'Do I need an IT background?', answer: 'No. Month 1 starts from cloud basics. If you are completely new to IT, a counsellor will suggest a short warm-up first.', link: { label: 'See month 1', href: '#month-1' } },
      { question: 'Are classes live or recorded?', answer: 'Both. Classes are taught live online, and every class is recorded and up the same night.', link: { label: 'Open your classes', href: '/dashboard' } },
      { question: 'What happens in a lab?', answer: 'You get a task and a real cloud account. You build it, and a mentor checks your work and tells you what to fix.', link: { label: 'See the labs', href: '#labs' } },
      { question: 'Do I get a certificate?', answer: 'Yes, a CEAP certificate employers can verify online. AWS, Azure and Google Cloud exam fees are paid to the exam provider.', link: { label: 'Check a certificate', href: '/verify' } },
      { question: 'Do you guarantee a job?', answer: 'No, and be wary of anyone who does. We give you the skills, a capstone, mock interviews, CV and LinkedIn help, and introductions.', link: { label: 'See where learners work', href: '#learners' } },
      // INVENTED answer: confirm the plan for more courses with the owner.
      { question: 'Will there be other courses?', answer: 'Later, yes. For now we teach one program and put everything into it.', link: { label: 'See the program', href: '/courses/ceap' } },
    ],
  },
}


// Employer and client logos in apps/academy/public/cloudcadre/clients/ (SVG from Wikimedia Commons or Simple Icons; Aramco is a PNG drawn
// from its Wikimedia vector because that file is 1.1 MB). They are trademarks of their owners, shown to say who works with us (the
// footer disclaimer covers this). `height` keeps every logo at the same visual weight: marks are taller than wordmarks.
const client = (file: string, name: string, height: number, ext: 'svg' | 'png' = 'svg') => ({ name, logo: `/cloudcadre/clients/${file}.${ext}`, height })

// About page (plan/15 v13; mockup plan/mockups/about-v18.html, direction 1 "The bridge", clients grouped).
//
// CLAIMS FROM THE OLD SITE THAT THE OWNER MUST CONFIRM BEFORE LAUNCH (plan/15 §17), shown on the page as they stand:
//   - the five numbers: 2,000+ learners and alumni, 20+ working engineers as trainers, 15+ years average trainer experience,
//     100+ corporate clients, 5,000+ hiring company contacts;
//   - "Our trainers are working engineers with 15+ years of experience" (same claim, in the first rule);
//   - the years 2018 (a job alert group) and 2023 (training begins): the old site gave both as "the start";
//   - "taught from Pune";
//   - that each of the 20 companies is a real client, and that its brand rules allow its logo here.
// LEFT OUT ON PURPOSE: "30+ years", "30,000+ students" (they contradict the numbers above) and "99.1% success" (reads as a job promise).
// Leaders: no photos exist yet, so initials stand in. Add `photo` to each when there is one. "Vinod Sir": confirm the full name.
export const auroraAbout: AboutContent = {
  hero: {
    headline: 'We teach cloud the way the job works.',
    lead: 'Most courses stop at theory. We add real labs, a mentor who checks your work, and mock interviews.',
    primaryCta: { label: 'Join the program', href: '/pricing' },
    more: { label: 'Meet the people', href: '#people' },
    goal: {
      label: 'Our goal',
      title: 'From knowing it to doing it',
      gap: 'The gap',
      theory: 'Theory',
      job: 'The job',
      ready: 'Ready for day one',
      steps: ['Real labs', 'Mentor checks', 'Mock interviews'],
      line: 'Our goal: you can do the work, and show it in an interview.',
    },
  },
  numbers: {
    label: 'FinOps Trainings in numbers',
    items: [
      { value: 2000, suffix: '+', label: 'learners and alumni', href: '/#learners' },
      { value: 20, suffix: '+', label: 'working engineers teach', href: '#people' },
      { value: 15, suffix: '+', label: 'years average trainer experience', href: '#people' },
      { value: 100, suffix: '+', label: 'corporate clients', href: '#clients' },
      { value: 5000, suffix: '+', label: 'hiring company contacts', href: '#clients' },
    ],
  },
  rules: {
    title: 'How we get you there',
    lead: 'Three rules we keep in every class.',
    items: [
      { icon: 'build', title: 'Build it, don’t just watch it', text: 'Every topic ends in a real lab, in a real cloud account.' },
      { icon: 'people', title: 'Learn from people who do the job', text: 'Our trainers are working engineers with 15+ years of experience.' },
      { icon: 'result', title: 'Judged by where you get to', text: 'Mock interviews, CV and LinkedIn help, and introductions to hiring teams.' },
    ],
  },
  story: {
    title: 'How we got here',
    lead: 'From a job alert group to one focused program.',
    items: [
      { year: '2018', icon: 'bell', title: 'A job alert group', text: 'Ganesh starts a small group that shares IT job openings.' },
      { year: 'Then', icon: 'people', title: 'A hiring community', text: 'Job seekers and recruiters meet in one place, built on trust.' },
      { year: '2023', icon: 'terminal', title: 'Training begins', text: 'The focus moves to closing the gap between theory and real work.' },
      { year: 'Today', icon: 'flag', title: 'One program', text: 'CEAP: four months, live online, taught from Pune.' },
    ],
  },
  people: {
    title: 'The people behind it',
    lead: 'The two leaders of FinOps Trainings.',
    items: [
      { initials: 'V', name: 'Vinod Sir', role: 'CEO' },
      { initials: 'G', name: 'Ganesh G', role: 'Executive Director' },
    ],
  },
  clients: {
    title: 'Companies that work with us',
    lead: 'Corporate training clients and hiring partners.',
    footnote: 'Logos belong to their owners.',
    groups: [
      { title: 'IT services', note: 'Training and hiring', items: [client('tcs', 'TCS', 40), client('hcltech', 'HCLTech', 30), client('capgemini', 'Capgemini', 34), client('ntt-data', 'NTT Data', 30), client('cognizant', 'Cognizant', 30), client('infosys', 'Infosys', 36), client('wipro', 'Wipro', 44)] },
      { title: 'Technology', items: [client('microsoft', 'Microsoft', 30), client('google', 'Google', 34), client('adobe', 'Adobe', 30), client('dell', 'Dell', 46)] },
      { title: 'Consulting and banking', items: [client('pwc', 'PwC', 34), client('ey', 'EY', 52), client('hsbc', 'HSBC', 30)] },
      { title: 'Energy, industry and public sector', items: [client('chevron', 'Chevron', 52), client('shell', 'Shell', 46), client('aramco', 'Aramco', 44, 'png'), client('ab-inbev', 'AB InBev', 30), client('nhs', 'NHS', 30), client('united-nations', 'United Nations', 54)] },
    ],
  },
  end: auroraHome.end!,
}
