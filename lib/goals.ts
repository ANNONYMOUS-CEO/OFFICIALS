// What people come to Officials to do. Each goal lists clear first steps and the tools that matter for it.
export type Goal = "work" | "hire" | "sell" | "buy" | "company";
export type Tool = { href: string; icon: string; title: string; desc: string };

export const GOALS: { id: Goal; title: string; text: string; icon: string; steps: { title: string; text: string; href: string }[]; tools: Tool[] }[] = [
  { id: "work", icon: "briefcase", title: "Find work or be found", text: "Build your CV, appear on the feed, apply for jobs.",
    steps: [
      { title: "Fill in your profile", text: "Photo, headline and contact, so people know who you are.", href: "/profile" },
      { title: "Build your CV", text: "Write it once. You can print it or let employers download it.", href: "/cv" },
      { title: "Switch your CV on", text: "It then shows on the feed under Find talent.", href: "/cvcard" },
      { title: "Look at open jobs", text: "Search and apply with your profile.", href: "/jobs" },
    ],
    tools: [
      { href: "/profile", icon: "user", title: "My profile", desc: "Photo, headline and contact" },
      { href: "/cv", icon: "doc", title: "My CV", desc: "Build it once, print or send it" },
      { href: "/cvcard", icon: "eye", title: "My CV on the feed", desc: "Switch it on or off, see who looked" },
      { href: "/jobs", icon: "briefcase", title: "Find jobs", desc: "Search and apply with your profile" },
      { href: "/applications", icon: "check", title: "My applications", desc: "Track jobs you applied for" },
      { href: "/portfolio", icon: "palette", title: "My portfolio", desc: "Show your best work" },
      { href: "/vault", icon: "doc", title: "My vault", desc: "Certificates and papers, private to you" },
      { href: "/letters", icon: "mail", title: "Letters", desc: "Application, resignation and more" },
      { href: "/photo", icon: "camera", title: "Photo studio", desc: "Passport and profile photos" },
    ] },
  { id: "hire", icon: "user", title: "Hire people", text: "Browse CVs, call people, post jobs.",
    steps: [
      { title: "Browse people", text: "Open the feed on Find talent and read CVs.", href: "/?mode=cv" },
      { title: "Call or message", text: "Open a CV, then call or message the person.", href: "/?mode=cv" },
      { title: "Post a job", text: "Say what you need. People apply with their CV and you choose.", href: "/jobs/new" },
    ],
    tools: [
      { href: "/?mode=cv", icon: "search", title: "Browse CVs", desc: "People looking for work" },
      { href: "/jobs/new", icon: "plus", title: "Post a job", desc: "Say what you need, people apply" },
      { href: "/jobs/mine", icon: "briefcase", title: "Jobs I posted", desc: "See applicants and choose" },
      { href: "/saved", icon: "bookmark", title: "Saved", desc: "People and pages you bookmarked" },
      { href: "/company", icon: "building", title: "Company and jobs", desc: "Team, letters, job posts" },
      { href: "/messages", icon: "chat", title: "Messages", desc: "Chats with candidates" },
    ] },
  { id: "sell", icon: "store", title: "Sell or offer a service", text: "Show your products or services to people near you.",
    steps: [
      { title: "Create your business page", text: "Name, contacts and what you do. You get a QR code.", href: "/business" },
      { title: "Add your first listing", text: "Photos, price and how people get it.", href: "/listings/new" },
      { title: "Share your page", text: "Print the QR code or send your link.", href: "/business" },
      { title: "Answer messages", text: "Customers write to you here.", href: "/messages" },
    ],
    tools: [
      { href: "/business", icon: "store", title: "Business pages", desc: "Your public page and QR code" },
      { href: "/listings", icon: "store", title: "My listings", desc: "Things you sell and services you offer" },
      { href: "/studio", icon: "palette", title: "Studio", desc: "Invoices, cards, flyers and logos" },
      { href: "/messages", icon: "chat", title: "Messages", desc: "Chats with customers" },
      { href: "/requests", icon: "check", title: "Requests", desc: "Work customers asked you to do" },
    ] },
  { id: "buy", icon: "search", title: "Buy or find a service", text: "Shops, plumbers, mechanics, cleaners near you.",
    steps: [
      { title: "Check your location", text: "Set a base address, or use your current location.", href: "/?mode=business" },
      { title: "Shop for things", text: "Search products and shops by distance.", href: "/?mode=business" },
      { title: "Find someone to do a job", text: "Walk in, or they come to you.", href: "/?mode=service" },
    ],
    tools: [
      { href: "/?mode=business", icon: "store", title: "Shop and buy", desc: "Products and shops near you" },
      { href: "/?mode=service", icon: "pin", title: "Hire a service", desc: "Plumbers, cleaners, mechanics" },
      { href: "/saved", icon: "bookmark", title: "Saved", desc: "Things you bookmarked" },
      { href: "/requests", icon: "check", title: "My requests", desc: "Work you asked for" },
      { href: "/messages", icon: "chat", title: "Messages", desc: "Chats with sellers" },
    ] },
  { id: "company", icon: "building", title: "Run a company or team", text: "Staff, letters, approvals, ID cards, signatures.",
    steps: [
      { title: "Set up your company", text: "Name, logo, stamp.", href: "/company" },
      { title: "Add your signature", text: "Scan or draw it once.", href: "/signature" },
      { title: "Invite your team", text: "Staff get ID cards and can send letters for approval.", href: "/company" },
    ],
    tools: [
      { href: "/company", icon: "building", title: "Company", desc: "Team, letters for approval, jobs" },
      { href: "/signature", icon: "pen", title: "Signature", desc: "Scan or draw once, sign anywhere" },
      { href: "/studio", icon: "palette", title: "Studio", desc: "Letters, invoices, ID cards, flyers" },
      { href: "/links", icon: "check", title: "Invitations", desc: "Memberships and partnerships" },
      { href: "/notifications", icon: "bell", title: "Alerts", desc: "Approvals, invites and applicants" },
    ] },
];

export const ALL_TOOLS: Tool[] = (() => { const seen = new Set<string>(); const out: Tool[] = []; for (const g of GOALS) for (const t of g.tools) if (!seen.has(t.href)) { seen.add(t.href); out.push(t); } return out; })();
