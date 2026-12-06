import type { ComponentType, ReactNode } from 'react'

/** Everything a theme may know about the academy. Plain data: themes never touch the database. */
export interface BrandInfo {
  name: string
  tagline?: string | null
  logoUrl?: string | null
  logoDarkUrl?: string | null
  contact?: { email?: string; phone?: string; whatsapp?: string; address?: string }
  showPoweredBy: boolean
  platformName: string
  /** Current year, supplied by the app so themes never call new Date() while prerendering. */
  year: number
}

export interface NavItem {
  label: string
  href: string
  /** A shorter label for the phone link row, where four tabs share 390px. */
  shortLabel?: string
}

/** Marks of the platforms the academy teaches. Themes ship the artwork; content only names it. */
export type LogoKey = 'aws' | 'azure' | 'gcp' | 'kubernetes' | 'docker' | 'terraform' | 'github' | 'python' | 'finops'

/**
 * Site-wide copy that surrounds every page (announcement bar, footer). Optional: a theme must look right
 * without it. Until CMS blocks exist (plan/05 §4) the app supplies it from `lib/aurora-content.ts`.
 */
export interface SiteContent {
  /** One line above the header. The link goes to WhatsApp, so it shows only when the academy has a number. */
  announcement?: { text: string; linkLabel: string }
  footerColumns?: Array<{ title: string; links: NavItem[] }>
  legal?: NavItem[]
  /** Photo beside the sign-in form (themes with a split sign-in layout). */
  authArt?: { image: HomeImage; tag?: string }
  /** A finished square poster per course, keyed by course slug. It replaces the course page's photo, uncropped. */
  coursePosters?: Record<string, HomeImage>
  /** Course slugs whose price is only the first instalment: the page and the checkout say so, and no struck price is shown. */
  courseInstalments?: string[]
  /** Small print under the footer, for example trademark ownership. */
  disclaimer?: string
}

/**
 * The signed-in person, for the navbar (plan/16 §7). Themes render the account menu from this; the app decides
 * what the links are. Log out is a form POST to `logoutHref`, so it works without JavaScript.
 */
export interface ViewerInfo {
  name: string
  email?: string
  /** Two letters for the avatar while there is no photo. */
  initials: string
  /** Account links above the divider: Profile, Subscription, Payments, Password and devices (+ Admin panel for staff). */
  menu: Array<NavItem & { icon?: string }>
  /** POST target that ends this device's session. */
  logoutHref: string
  /** Set on the home page only: an outline button to the dashboard beside the account button. */
  homeButton?: NavItem
}

export interface SiteLayoutProps {
  brand: BrandInfo
  nav: NavItem[]
  /**
   * Where the primary header action points (sign in, or the learner dashboard when signed in). `viewer` is set when
   * signed in; `signup`, when given, is a second action for visitors without an account.
   */
  account: { label: string; href: string; viewer?: ViewerInfo; signup?: NavItem }
  site?: SiteContent
  children: ReactNode
}

export interface AuthLayoutProps {
  brand: BrandInfo
  site?: SiteContent
  children: ReactNode
}

export interface HomeImage { src: string; alt: string }

/** A tool or step of the program. Themes ship the artwork (a platform logo, or a drawn icon) and the name. */
export type TopicKey = 'aws' | 'azure' | 'gcp' | 'finops' | 'terraform' | 'docker' | 'kubernetes' | 'cicd' | 'capstone' | 'panel' | 'interview' | 'cv'

/**
 * The small moving drawing of what a month builds. Built in code by the theme; content picks one and gives it its words
 * and figures, so no figure is ever written into a theme.
 */
export type MonthDrawing =
  | { kind: 'clouds' }
  | { kind: 'bill'; title: string; total: number; cuts: Array<{ label: string; amount: number }> }
  | { kind: 'pipeline' }
  | { kind: 'review'; checks: string[]; done: string }

export interface ProgramMonth {
  /** 1 to 4. Shown as "Month 1"; `#month-1` on the home page opens it. */
  n: number
  /** Two or three words for the hero's month tabs: "Three clouds". */
  short: string
  /** What you build, outcome first: "One app on three clouds". */
  title: string
  /** Number of labs; 0 for a month without any (the capstone). */
  labs: number
  /** The thing you finish the month with, one line. */
  project: string
  drawing: MonthDrawing
  modules: Array<{ topic: TopicKey; title: string; note?: string }>
}

/** One lab on the home page: a short terminal screen and what the task is. */
export interface LabCard {
  topic: TopicKey
  title: string
  month: number
  minutes: number
  note: string
  screen: Array<{ kind: 'cmd' | 'out' | 'ok'; text: string }>
}

/** One day of the week in the batch ticket. `class` and `lab` carry a short time; a `free` day shows a dash. */
export interface BatchDay { day: string; kind: 'class' | 'lab' | 'free'; time?: string[] }

/**
 * Home page copy as one typed object (CloudCadre sells one program, CEAP; plan/15 v13, "In motion"). Every section is
 * optional and is skipped when absent, so an academy never shows a section it has no verified content for. These
 * sections map one to one onto the CMS block types in plan/05 §4. A link starting with `#` stays on the page;
 * `#month-2` also opens that month in the program section.
 */
export interface HomeContent {
  hero: {
    /** The H1: at most 8 words, plain, names the outcome. */
    headline: string
    lead: string
    /** Facts such as class times, used by sign-up. The batch date and fee are not among them: they live in `batch`. */
    facts: Array<{ label: string; value: string }>
    /** The one filled button. The closing band and the phone action bar go to the same place. */
    primaryCta: NavItem
    /** The text link beside it. */
    more: NavItem
  }
  /** A photo beside the sign in and sign up forms (hidden on phones). Without one, the form is the whole page. */
  authPhoto?: { src: string; alt: string }
  /** Where the syllabus PDF can be downloaded. Until it is set, the program section links to `program.outline`. */
  syllabusHref?: string
  /** Big numbers that count up, then the tools. Each number and each tool is a link. */
  numbers?: {
    items: Array<{ value: number; label: string; href: string }>
    toolsTitle: string
    tools: Array<{ topic: TopicKey; month: number }>
  }
  program?: {
    title: string
    lead: string
    /** The full outline, normally the program page. */
    outline: NavItem
    months: ProgramMonth[]
  }
  /** The same steps for every topic. Each card is a link. */
  how?: {
    title: string
    lead: string
    steps: Array<{ icon: 'live' | 'lab' | 'check' | 'replay'; title: string; text: string; link: NavItem }>
  }
  labs?: { title: string; lead: string; items: LabCard[] }
  placements?: {
    title: string
    /** Counted from the list. `prefix` and `suffix` wrap the number: "₹29 LPA". */
    stats: Array<{ value: number; label: string; prefix?: string; suffix?: string }>
    footnote: string
    items: Array<{
      name: string
      /** Square photo, cropped on the face. */
      photo: string
      /** Package in lakhs per annum, e.g. "9.5". */
      lpa: string
      now: string
      company: string
      /** The employer's logo (an image URL). Optional: the company name is shown in text when there is none. */
      logo?: string
    }>
  }
  /** The closing band before the footer: the filled button again, and a question on WhatsApp. */
  end?: { title: string; lead: string; askLabel: string }
  /** The next batch and its fee. Shown on the pricing page; the home page only uses `bar`. */
  batch?: {
    /** The H1 of the pricing page. */
    title: string
    /** The start date in short, "12 Jan", for places without the calendar (sign-up). */
    date: string
    /** "January 2027" */
    month: string
    /** "12" */
    day: string
    length: string
    week: BatchDay[]
    /** `title` heads the block ("Start with"), `per` says what the amount is ("first instalment"). */
    fee: { title: string; amount: string; per: string; alt: string }
    join: NavItem
    /** Questions about paying, under the ticket. */
    faqTitle: string
    faq: Array<{ question: string; answer: string }>
    /** Home page phone action bar: two short lines and the button label. No date, no price. */
    bar: { title: string; line: string; label: string }
  }
  talk?: {
    faqTitle: string
    faqLead: string
    /** The text WhatsApp opens with. The number itself comes from the academy's contact settings. */
    whatsappMessage?: string
    /** `link` follows the answer, for example "Check a certificate". */
    faq: Array<{ question: string; answer: string; link?: NavItem }>
  }
}

/**
 * About page copy (plan/15 v13, mockup plan/mockups/about-v18.html, direction 1 "The bridge"). Like `HomeContent`, every
 * figure and name is content, never theme code. Numbers that count up and the company logos carry their own links and sizes.
 */
export interface AboutContent {
  hero: {
    /** The H1: at most 8 words, says what we are here to do. */
    headline: string
    lead: string
    /** The one filled button. */
    primaryCta: NavItem
    /** The text link beside it. */
    more: NavItem
    /** The goal, drawn: theory on one side, the job on the other, three things that build the bridge between them. */
    goal: {
      /** Small label above the card title: "Our goal". */
      label: string
      title: string
      /** The label of the empty stretch before the bridge is built: "The gap". */
      gap: string
      theory: string
      job: string
      /** Green pill when the learner has crossed: "Ready for day one". */
      ready: string
      /** Exactly three, in the order the planks land. */
      steps: [string, string, string]
      /** The goal in one sentence, in the blue box under the drawing. */
      line: string
    }
  }
  /** Counted numbers. `suffix` follows the number ("+"). */
  numbers: { label: string; items: Array<{ value: number; suffix?: string; label: string; href: string }> }
  rules: { title: string; lead: string; items: Array<{ icon: 'build' | 'people' | 'result'; title: string; text: string }> }
  story: { title: string; lead: string; items: Array<{ year: string; icon: 'bell' | 'people' | 'terminal' | 'flag'; title: string; text: string }> }
  people: {
    title: string
    lead: string
    /** `photo` is optional: without one, `initials` stand in. */
    items: Array<{ initials: string; name: string; role: string; photo?: string }>
  }
  clients: {
    title: string
    lead: string
    footnote?: string
    /** Each group is a labelled row. `height` is the logo's height in px, chosen so every logo has the same visual weight. */
    groups: Array<{ title: string; note?: string; items: Array<{ name: string; logo: string; height: number }> }>
  }
  /** Closing band: same shape as the home page's. */
  end: NonNullable<HomeContent['end']>
}

/** Chrome-free wrapper for focus pages (lesson player, quiz): the theme's font and colours, no site menu. */
export interface FocusLayoutProps {
  brand: BrandInfo
  children: ReactNode
  /** Optional top bar for focus pages that need one (checkout): logo, a page name, and one way out. No site menu. */
  bar?: { title: string; exit?: NavItem; note?: string }
}

export interface HomePageProps {
  brand: BrandInfo
  content?: HomeContent
}

export interface AboutPageProps {
  brand: BrandInfo
  content: AboutContent
}

// DTOs the app hands to themes. They mirror what @educore/core returns, but are declared here so that
// themes (which may not import core) stay pure presentation.
export interface CourseCardDto {
  id: string
  slug: string
  kind: string
  title: string
  subtitle: string | null
  summary: string | null
  level: string
  deliveryMode: string
  lessonCount: number
  estimatedMinutes: number | null
  tags: string[]
  /** Lowest one-time price, for catalog cards. Null when nothing sells the course. */
  price: { amountMinor: number; compareAtMinor: number | null; currency: string } | null
  /** Anyone signed in may enrol for free. */
  enrolmentOpen: boolean
}
/** `previewHref` is set only for free previews: a page anyone may open without signing in. */
export interface LessonDto { id: string; title: string; type: string; durationSeconds: number | null; isPreview: boolean; previewHref?: string }
export interface SectionDto {
  id: string
  label: string | null
  title: string
  description: string | null
  lessons: LessonDto[]
  children: SectionDto[]
}
export interface OfferDto {
  amountMinor: number
  compareAtMinor: number | null
  currency: string
  /** Shown under the price, for example "GST 18%" when the price already includes it. */
  taxIncluded: boolean
  taxLabel: string | null
}
export interface CourseDto extends CourseCardDto {
  offer: OfferDto | null
  outcomes: string[]
  requirements: string[]
  sections: SectionDto[]
}

export interface CatalogPageProps {
  brand: BrandInfo
  courses: CourseCardDto[]
  /** Singular/plural nouns from the academy's terminology ("Course"/"Courses", "Program"/"Programs"). */
  terms: { course: string; courses: string }
}
/**
 * The one primary action on a course page. A link (`href`), a form action (`action`, a server action
 * the app supplies), or neither: then it renders as a disabled button explaining itself through `note`.
 */
export interface CourseCta {
  label: string
  href?: string
  action?: (formData: FormData) => void | Promise<void>
  note?: string
}
export interface CoursePageProps {
  brand: BrandInfo
  site?: SiteContent
  course: CourseDto
  cta: CourseCta
  terms: { course: string; courses: string }
  /** The list this course belongs to. Absent when it is the academy's only course: no breadcrumb back. */
  catalogHref?: string
}

export interface NotFoundPageProps {
  /** Where most people want to go (the program or the course list), when there is one. */
  primary?: NavItem
  secondary: NavItem
}

/** plan/05 §5. Pages and blocks join this contract as the modules that need them are built. */
export interface ThemeContract {
  key: string
  SiteLayout: ComponentType<SiteLayoutProps>
  AuthLayout: ComponentType<AuthLayoutProps>
  FocusLayout: ComponentType<FocusLayoutProps>
  HomePage: ComponentType<HomePageProps>
  CatalogPage: ComponentType<CatalogPageProps>
  CoursePage: ComponentType<CoursePageProps>
  /** Optional: without it there is no /pricing page. Takes the same content as the home page. */
  PricingPage?: ComponentType<HomePageProps>
  /** Optional: without it there is no /about page. */
  AboutPage?: ComponentType<AboutPageProps>
  /** Optional: without it the app draws its own plain "page not found". */
  NotFoundPage?: ComponentType<NotFoundPageProps>
}
