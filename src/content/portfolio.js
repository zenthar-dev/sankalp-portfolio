/**
 * Centralized editable portfolio data for Zenthar — Sankalp Tiwari.
 *
 * Edit content here without touching presentation components.
 * Unknown personal URLs, emails, metrics, and screenshots are intentionally left empty
 * or clearly marked as editable placeholders — never fabricated.
 */

export const PROFILE = {
  brand: 'Zenthar',
  name: 'Sankalp Tiwari',
  role: 'Developer + Creative Technologist',
  headline: 'I build digital experiences where engineering meets imagination.',
  subheadline:
    'I enjoy turning ideas into interactive interfaces — combining frontend engineering, thoughtful design, and creative experimentation to make technology feel more human.',
  availability: {
    enabled: true,
    label: 'Open to internships & creative collaborations',
  },
  positioningStatement:
    "I approach development with an engineer's logic and a designer's curiosity.",
  location: 'Pune, India',
  education: 'B.Tech Computer Science Engineering',
  institution: 'PW Institute of Innovation, Pune',
  currentRole: 'Frontend Developer Intern — PW LeapX',
  focusAreas: [
    'Interactive interfaces',
    'Creative coding',
    'Frontend engineering',
    'Visual experimentation',
  ],
  aboutHeading: 'Not just building interfaces. Thinking about how they feel.',
  aboutParagraphs: [
    "I'm Sankalp Tiwari, a Computer Science Engineering student and Developer + Creative Technologist who enjoys exploring the space between engineering and design.",
    'I started with curiosity about how things work. That curiosity gradually turned into an interest in building things — from frontend interfaces and interactive components to experiments that combine animation, visuals, and code.',
    'I enjoy understanding the small details that make a digital experience feel complete: how a component responds, how information is presented, how an interaction guides someone, and how a design can remain beautiful without becoming difficult to use.',
    "Through my work and projects, I've been developing my skills in frontend development, software engineering, problem-solving, and creative implementation.",
    "I don't want to build interfaces that simply look impressive in a screenshot. I want to build experiences that make people want to interact with them.",
  ],
};

export const GREETINGS = [
  { text: 'Hello', lang: 'en' },
  { text: 'Namaste', lang: 'hi' },
  { text: 'Konnichiwa', lang: 'ja' },
  { text: 'Bonjour', lang: 'fr' },
  { text: 'Hola', lang: 'es' },
  { text: 'Marhaba', lang: 'ar' },
  { text: 'Hallo', lang: 'de' },
];

export const NAV_SECTIONS = [
  { id: 'intro', label: 'Intro', index: '01' },
  { id: 'about', label: 'About', index: '02' },
  { id: 'skills', label: 'Skills', index: '03' },
  { id: 'experience', label: 'Experience', index: '04' },
  { id: 'projects', label: 'Projects', index: '05' },
  { id: 'case-study', label: 'Case Study', index: '06' },
  { id: 'beyond', label: 'Beyond Code', index: '07' },
  { id: 'contact', label: 'Contact', index: '08' },
];

export const SKILL_GROUPS = [
  {
    id: 'frontend',
    code: '01',
    title: 'Frontend Development',
    summary: 'Structuring responsive, accessible interfaces with tactile interaction.',
    accent: 'cobalt',
    items: [
      { name: 'HTML', note: 'Semantic markup & accessible structure' },
      { name: 'CSS', note: 'Layouts, responsive systems & motion' },
      { name: 'JavaScript', note: 'State logic, DOM & asynchronous flows' },
      { name: 'React', note: 'Component architecture & shared context' },
      { name: 'Responsive Web Design', note: 'Fluid layouts across desktop & mobile' },
      { name: 'UI Implementation', note: 'Translating design intent into working code' },
    ],
  },
  {
    id: 'backend',
    code: '02',
    title: 'Backend & Programming',
    summary: 'Building reliable application logic, APIs, and data models.',
    accent: 'sakura',
    items: [
      { name: 'Java', note: 'Core language & structured problem solving' },
      { name: 'Spring Boot', note: 'Exploring backend service fundamentals' },
      { name: 'Python', note: 'Scripting, tooling & visual experiments' },
      { name: 'MySQL', note: 'Relational schemas & query fundamentals' },
      { name: 'REST API fundamentals', note: 'Client-server integration & data flow' },
      { name: 'Object-Oriented Programming', note: 'Encapsulation & modular design' },
    ],
  },
  {
    id: 'cs',
    code: '03',
    title: 'Computer Science',
    summary: 'Core engineering foundations guiding how systems are designed.',
    accent: 'lavender',
    items: [
      { name: 'Data Structures & Algorithms', note: 'Complexity & structured thinking' },
      { name: 'Operating Systems', note: 'Processes, memory & scheduling basics' },
      { name: 'DBMS', note: 'Normalization, transactions & storage' },
      { name: 'Problem Solving', note: 'Breaking ambiguous tasks into small steps' },
      { name: 'Programming Fundamentals', note: 'Clean logic & maintainable code habits' },
    ],
  },
  {
    id: 'design',
    code: '04',
    title: 'Design & Creative Tools',
    summary: 'Connecting visual storytelling, tooling, and collaborative workflows.',
    accent: 'cobalt',
    items: [
      { name: 'Figma', note: 'Interface exploration & layout planning' },
      { name: 'Git & GitHub', note: 'Branches, pull requests & conflict resolution' },
      { name: 'Power BI', note: 'Structured dashboards & visual reporting' },
      { name: 'Data Visualization', note: 'Communicating patterns clearly' },
      { name: 'DaVinci Resolve', note: 'Video pacing & visual storytelling' },
      { name: 'Creative UI Experimentation', note: 'Motion, shaders & interactive studies' },
    ],
  },
];

export const EXPERIENCE = [
  {
    id: 'pw-leapx',
    organization: 'PW LeapX',
    role: 'Frontend Developer Intern',
    period: '2026 – Present',
    summary:
      'Working on frontend development tasks and collaborative product interfaces, contributing to responsive layouts, reusable UI modules, and interface improvements.',
    highlights: [
      'Admin dashboard with responsive sidebar and hamburger navigation.',
      'Product catalogue interface and Cartella-inspired design direction.',
      'Weather and news interface components.',
      'Event registration and management interface improvements.',
      'Trello-style project management board and Team Member Module.',
      'Student Progress Tracker authentication module.',
      'UI refinements involving mobile responsiveness and light-theme implementation.',
      'GitHub collaboration, pull request handling, and merge conflict resolution.',
    ],
    technologies: ['React', 'JavaScript', 'HTML', 'CSS', 'Context API', 'Git & GitHub'],
  },
];

export const PROJECTS = [
  {
    slug: 'student-progress-tracker-auth',
    title: 'Student Progress Tracker — Authentication Module',
    shortTitle: 'Student Progress Tracker Auth',
    category: 'Frontend Engineering / Authentication',
    type: 'Featured Module',
    role: 'Frontend Developer — Module 3',
    year: '2026',
    summary:
      'An authentication module for a student progress tracking application, focusing on protected navigation, login flows, and shared frontend authentication state.',
    technologies: ['React', 'JavaScript', 'Context API', 'React Router', 'JSON Server'],
    previewVariant: 'auth-flow',
    featured: true,
    caseStudyAnchor: '#case-study',
    links: {
      github: '', // Add your verified repository URL here
      live: '', // Add your verified live demo URL here
    },
  },
  {
    slug: 'trello-project-board',
    title: 'Trello-style Project Management Board',
    shortTitle: 'Project Management Board',
    category: 'Collaborative UI / Module',
    type: 'Team Contribution',
    role: 'Frontend Contributor — Board & Team Member Module',
    year: '2026',
    summary:
      'Board-based task organization interface with a dedicated Team Member Module designed to keep collaborative project workflows structured and legible.',
    technologies: ['React', 'JavaScript', 'CSS', 'Responsive Design'],
    previewVariant: 'kanban',
    featured: false,
    links: {
      github: '',
      live: '',
    },
  },
  {
    slug: 'product-catalogue-interface',
    title: 'Product Catalogue Interface',
    shortTitle: 'Product Catalogue',
    category: 'E-Commerce UI Direction',
    type: 'Interface Module',
    role: 'Frontend Contributor',
    year: '2026',
    summary:
      'Responsive catalogue layout following a Cartella-inspired visual direction, focused on clean product hierarchy, browsing comfort, and mobile adaptability.',
    technologies: ['HTML', 'CSS', 'JavaScript', 'React'],
    previewVariant: 'catalogue',
    featured: false,
    links: {
      github: '',
      live: '',
    },
  },
  {
    slug: 'weather-news-dashboard',
    title: 'Weather & News Dashboard',
    shortTitle: 'Weather & News UI',
    category: 'Information Interface',
    type: 'UI Components',
    role: 'Frontend Contributor',
    year: '2026',
    summary:
      'Modular weather and news display components designed to organize changing daily updates into calm, scannable cards across screen sizes.',
    technologies: ['JavaScript', 'React', 'REST API', 'CSS'],
    previewVariant: 'weather-news',
    featured: false,
    links: {
      github: '',
      live: '',
    },
  },
  {
    slug: 'admin-dashboard',
    title: 'Admin Dashboard',
    shortTitle: 'Admin Dashboard',
    category: 'Responsive Layout System',
    type: 'Interface Module',
    role: 'Frontend Contributor',
    year: '2026',
    summary:
      'Dashboard navigation shell featuring a responsive sidebar, hamburger menu transitions, and light-theme refinements built for consistent usability on mobile.',
    technologies: ['React', 'CSS', 'Responsive Layout', 'UI Systems'],
    previewVariant: 'dashboard',
    featured: false,
    links: {
      github: '',
      live: '',
    },
  },
  {
    slug: 'event-registration-interface',
    title: 'Event Registration & Management Interface',
    shortTitle: 'Event Registration UI',
    category: 'Forms & Workflows',
    type: 'Interface Improvements',
    role: 'Frontend Contributor',
    year: '2026',
    summary:
      'Interface improvements for event registration and management flows, prioritizing clear form structure, mobile responsiveness, and smoother interaction states.',
    technologies: ['HTML', 'CSS', 'JavaScript', 'React'],
    previewVariant: 'events',
    featured: false,
    links: {
      github: '',
      live: '',
    },
  },
];

export const FEATURED_CASE_STUDY = {
  eyebrow: 'Featured Case Study · Sample Entry',
  title: 'Student Progress Tracker — Authentication Module',
  role: 'Frontend Developer — Module 3',
  category: 'Frontend Engineering / Authentication',
  year: '2026',
  stack: [
    'React',
    'JavaScript',
    'Context API',
    'React Router',
    'Local Storage',
    'Session Storage',
    'JSON Server',
  ],
  note: 'Sample entry based on my described module contribution — no fabricated metrics or outcomes.',
  chapters: [
    {
      id: 'overview',
      number: '01',
      title: 'Overview',
      body: [
        'An authentication module designed for a student progress tracking application, focusing on protected navigation, login flows, and managing authentication state across the frontend.',
        'Working as Module 3 alongside the rest of the application, the goal was to provide a clear entry boundary that other views could rely on without duplicating session checks.',
      ],
      bullets: [
        'AuthContext-based shared authentication state.',
        'AuthGuard and protected route navigation.',
        'Login form interface connected to mock JWT-style authentication.',
        'Integration with a JSON Server development environment on port 3001.',
      ],
    },
    {
      id: 'problem',
      number: '02',
      title: 'The Problem',
      body: [
        'The application needed a structured way to manage user authentication and prevent unauthenticated visitors from accessing protected areas directly.',
        'Without a central source of truth for session state, individual pages would drift out of sync or leave routes exposed during navigation.',
      ],
    },
    {
      id: 'approach',
      number: '03',
      title: 'My Approach',
      body: [
        'I organized authentication state inside a shared React Context so login status, user session data, and logout actions stayed accessible from any route.',
        'Protected views were wrapped behind an AuthGuard component using React Router, keeping access checks separate from page presentation.',
      ],
    },
    {
      id: 'decisions',
      number: '04',
      title: 'Technical Decisions',
      decisions: [
        {
          label: 'Shared AuthContext',
          text: 'Centralizing authentication state kept components decoupled from storage reads and allowed route guards and navigation bars to react immediately when a session changed.',
        },
        {
          label: 'Protected Routes via AuthGuard',
          text: 'Placing route checks in a dedicated wrapper prevented unauthenticated navigation to protected screens without repeating redirect logic inside every view.',
        },
        {
          label: 'Local & Session Storage (Mock Environment)',
          text: 'Using browser storage alongside a JWT-style mock flow made session persistence testable in the local JSON Server environment (port 3001) while keeping clear boundaries for a real backend later.',
        },
      ],
    },
    {
      id: 'implementation',
      number: '05',
      title: 'Implementation',
      body: [
        'The login interface validates user input before dispatching credentials to the mock authentication layer running on JSON Server (port 3001).',
        'On sign-in, session details are persisted according to the chosen storage mechanism and propagated through AuthContext, unlocking guarded routes seamlessly.',
      ],
      flowSteps: ['Login Form', 'Mock JWT Flow', 'AuthContext', 'AuthGuard', 'Protected Routes'],
    },
    {
      id: 'learned',
      number: '06',
      title: 'What I Learned',
      body: [
        'Designing authentication as a standalone frontend module reinforced how important clear contracts are when multiple teammates build on top of shared state.',
        'It also sharpened my eye for edge cases around route guards, storage persistence, and collaborating cleanly through GitHub pull requests and merge conflicts.',
      ],
    },
  ],
};

export const BEYOND_CODE = {
  heading: "Curiosity doesn't stop at code.",
  intro:
    'The best interfaces rarely come from looking at code editors alone. Outside coursework and builds, these interests shape how I think about rhythm, framing, and feel.',
  items: [
    {
      code: 'A',
      title: 'Creative Experimentation',
      text: 'Testing small interactive ideas — subtle lighting, layered depth, and calm micro-interactions — simply to see what feels alive.',
    },
    {
      code: 'B',
      title: 'Learning Through Building',
      text: 'Turning unfamiliar concepts into small working prototypes helps me understand why a tool behaves the way it does, not just its syntax.',
    },
    {
      code: 'C',
      title: 'Visual Storytelling',
      text: 'Thinking about atmosphere, contrast, and pacing — whether in a landing sequence, a shrine environment, or a video timeline.',
    },
    {
      code: 'D',
      title: 'Music & Singing',
      text: 'A grounding creative outlet that keeps me tuned to timing, emotion, and knowing when a pause matters as much as a note.',
    },
    {
      code: 'E',
      title: 'Interactive Digital Experiences',
      text: 'Drawn to websites, small web worlds, and interfaces that reward curiosity instead of presenting static walls of information.',
    },
  ],
};

export const CONTACT = {
  heading: "Have an idea? Let's make something meaningful.",
  body: "I'm always interested in connecting with people who enjoy building thoughtful digital experiences, exploring ideas, and solving interesting problems.",
  // Leave blank until you add your verified email address.
  email: '',
  emailPlaceholder: 'you@example.com (editable in src/content/portfolio.js)',
  socials: [
    { label: 'GitHub', url: '', handle: 'Add GitHub URL' },
    { label: 'LinkedIn', url: '', handle: 'Add LinkedIn URL' },
  ],
};
