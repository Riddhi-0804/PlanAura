import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ChatMessage,
  EventPlan,
  EventRecord,
  EventWorkspaceData,
  UserProfile,
} from '../src/types.ts';
import { hashPassword } from './auth.ts';

interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  events: EventRecord[];
  eventPlans: EventPlan[];
  chatMessages: ChatMessage[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'planaura.json');

export const DEMO_USER_ID = 'user_demo_judge';
export const DEMO_USER_EMAIL = 'demo@planaura.app';

function createSeedDatabase(): DatabaseSchema {
  const now = new Date().toISOString();
  const demoUser: StoredUser = {
    id: DEMO_USER_ID,
    name: 'Elena Vance (Demo)',
    email: DEMO_USER_EMAIL,
    isDemo: true,
    passwordHash: hashPassword('PlanAuraDemo2026!'),
    preferences: { defaultCurrency: 'USD' },
    createdAt: now,
  };

  const event1Id = 'evt_summit_demo';
  const event2Id = 'evt_fest_demo';

  const events: EventRecord[] = [
    {
      id: event1Id,
      userId: DEMO_USER_ID,
      title: 'Autumn Product & Design Summit',
      eventType: 'Corporate Meetup',
      eventDate: '2026-10-18',
      totalBudget: 18500,
      currency: 'USD',
      guestCount: 120,
      notes: 'Half-day leadership and product design summit with two keynote sessions, breakout roundtables, and evening networking reception. Vegetarian and gluten-free catering required.',
      status: 'approved',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: event2Id,
      userId: DEMO_USER_ID,
      title: 'Willow Creek Campus Spring Fest',
      eventType: 'College Fest',
      eventDate: '2026-04-25',
      totalBudget: 9500,
      currency: 'USD',
      guestCount: 350,
      notes: 'Outdoor quad festival featuring indie acoustic sets, student maker booths, food truck vouchers, and sunset lighting.',
      status: 'approved',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const eventPlans: EventPlan[] = [
    {
      eventId: event1Id,
      strategySummary:
        'At $154.17 per guest across 120 attendees, the summit prioritizes acoustic clarity, seamless dietary-labeled catering, and built-in 15-minute transition buffers between keynotes and breakout roundtables while holding a 10% contingency reserve.',
      subTasks: [
        'Lock modular venue with main stage plus 3 acoustic breakout zones',
        'Design staggered check-in and badge pickup to clear 120 arrivals in 25 minutes',
        'Allocate 40% to seasonal grazing catering with explicit GF/Vegan stations',
        'Schedule dedicated AV redundancy test 90 minutes prior to doors open',
      ],
      schedule: [
        {
          id: 'sch_1',
          startTime: '12:00',
          endTime: '13:00',
          title: 'Vendor Load-In & AV Soundcheck',
          owner: 'Production Lead',
          location: 'Main Atrium & Stage',
          notes: 'Verify dual wireless lapel mics, clicker battery, and backup HDMI feed.',
          category: 'Logistics',
        },
        {
          id: 'sch_2',
          startTime: '13:00',
          endTime: '13:40',
          title: 'Guest Check-In, Badge Pickup & Espresso Bar',
          owner: 'Registration Desk',
          location: 'North Lobby',
          notes: 'Two alphabetical QR check-in lanes plus dietary color dots on badges.',
          category: 'Buffer',
        },
        {
          id: 'sch_3',
          startTime: '13:40',
          endTime: '14:30',
          title: 'Opening Keynote: Designing Calm Systems',
          owner: 'VP of Product',
          location: 'Cedar Hall',
          notes: 'Includes 10-minute moderated audience Q&A.',
          category: 'Program',
        },
        {
          id: 'sch_4',
          startTime: '14:30',
          endTime: '14:45',
          title: 'Transition & Refreshment Buffer',
          owner: 'Floor Coordinator',
          location: 'Courtyard Corridor',
          notes: '15-minute buffer for room reset and movement to breakout tables.',
          category: 'Buffer',
        },
        {
          id: 'sch_5',
          startTime: '14:45',
          endTime: '15:45',
          title: 'Interactive Design Critique Roundtables',
          owner: 'Track Facilitators',
          location: 'Rooms A, B & C',
          notes: '3 concurrent groups of 40 with printed prompt boards and tabletop mics.',
          category: 'Program',
        },
        {
          id: 'sch_6',
          startTime: '15:45',
          endTime: '16:15',
          title: 'Closing Fireside & Takeaways Synthesis',
          owner: 'Head of Design',
          location: 'Cedar Hall',
          notes: 'Live Q&A and announcement of Q4 fellowship tracks.',
          category: 'Program',
        },
        {
          id: 'sch_7',
          startTime: '16:15',
          endTime: '18:00',
          title: 'Botanical Grazing Reception & Networking',
          owner: 'Catering & Host Team',
          location: 'Glasshouse Terrace',
          notes: 'Separate labeled vegan/GF platter station and zero-proof botanical mocktails.',
          category: 'Catering',
        },
      ],
      budgetSplit: [
        {
          id: 'bud_1',
          category: 'Venue',
          item: 'Cedar Hall + 3 Breakout Rooms (6 hr rental + tables)',
          estimatedCost: 5200,
          notes: 'Includes baseline security and janitorial fee.',
        },
        {
          id: 'bud_2',
          category: 'Food',
          item: 'Espresso bar, afternoon snacks & grazing reception (120 guests)',
          estimatedCost: 6800,
          notes: '$56.67/head inclusive of service staff, vegan & GF stations.',
        },
        {
          id: 'bud_3',
          category: 'Tech/AV',
          item: 'Stage PA, 4 wireless mics, projection & dedicated AV tech',
          estimatedCost: 2600,
          notes: 'Includes redundant backup projector and recording feed.',
        },
        {
          id: 'bud_4',
          category: 'Decor',
          item: 'Potted greenery rentals, wayfinding signage & recycled badges',
          estimatedCost: 1850,
          notes: 'Rentable living plants reduce single-use floral waste.',
        },
        {
          id: 'bud_5',
          category: 'Contingency',
          item: 'Reserve fund (11% buffer for overtime or last-minute AV)',
          estimatedCost: 2050,
          notes: 'Held unallocated until day-of signoff.',
        },
      ],
      checklist: [
        {
          id: 'chk_1',
          phase: 'Pre-event',
          task: 'Finalize venue contract and confirm ADA elevator & terrace access',
          deadline: '2026-09-10',
          owner: 'Operations Lead',
          completed: true,
        },
        {
          id: 'chk_2',
          phase: 'Pre-event',
          task: 'Collect guest dietary restrictions and confirm dedicated GF/Vegan prep',
          deadline: '2026-10-04',
          owner: 'Catering Coordinator',
          completed: true,
        },
        {
          id: 'chk_3',
          phase: 'Pre-event',
          task: 'Send calendar invites and QR check-in passes to all 120 registrants',
          deadline: '2026-10-12',
          owner: 'Registration Lead',
          completed: false,
        },
        {
          id: 'chk_4',
          phase: 'Day-of',
          task: 'Run dual-mic soundcheck and verify slide aspect ratios (16:9)',
          deadline: '2026-10-18 12:15',
          owner: 'AV Engineer',
          completed: false,
        },
        {
          id: 'chk_5',
          phase: 'Day-of',
          task: 'Place directional signage at elevator bank and breakout corridors',
          deadline: '2026-10-18 12:45',
          owner: 'Floor Coordinator',
          completed: false,
        },
        {
          id: 'chk_6',
          phase: 'Post-event',
          task: 'Send slide deck recap and 3-question feedback pulse within 24 hours',
          deadline: '2026-10-19',
          owner: 'Program Lead',
          completed: false,
        },
      ],
      agentAuditLogs: [
        {
          id: 'aud_1',
          severity: 'high',
          area: 'Schedule',
          issueDetected: 'Initial draft allotted only 15 minutes for 120-person registration and had zero transition buffer before breakout rooms.',
          resolutionApplied: 'Expanded check-in window to 40 minutes with dual QR lanes and inserted a 15-minute movement buffer at 14:30.',
          status: 'resolved',
          timestamp: now,
        },
        {
          id: 'aud_2',
          severity: 'medium',
          area: 'Budget',
          issueDetected: 'Catering estimate omitted dedicated allergen-safe plating staff and service gratuity.',
          resolutionApplied: 'Consolidated decor via live plant rentals (-$450) and reallocated funds to cover catering staff and an 11% contingency reserve.',
          status: 'resolved',
          timestamp: now,
        },
      ],
      approvalBadgeText: 'Ready to Go!',
      updatedAt: now,
    },
    {
      eventId: event2Id,
      strategySummary:
        'At $27.14 per student across 350 attendees, the campus fest focuses on cost-effective outdoor stage power, voucher-controlled food trucks to cap catering spend, and an explicit rain-plan indoor backup.',
      subTasks: [
        'Secure campus quad permit and inclement-weather Student Union fallback',
        'Issue $15 prepaid food truck vouchers for the first 350 check-ins',
        'Coordinate 3 acoustic/indie sets with 20-minute changeover buffers',
      ],
      schedule: [
        {
          id: 'sch_f1',
          startTime: '14:00',
          endTime: '15:30',
          title: 'Stage Rigging, Generator Placement & Booth Check-In',
          owner: 'Campus Ops',
          location: 'Main Quad',
          notes: 'Cable ramps installed across pedestrian walkways.',
          category: 'Logistics',
        },
        {
          id: 'sch_f2',
          startTime: '15:30',
          endTime: '16:00',
          title: 'Gates Open & Wristband / Food Voucher Distribution',
          owner: 'Student Volunteers',
          location: 'West Arch Entrance',
          notes: '30-minute soft opening buffer before first live act.',
          category: 'Buffer',
        },
        {
          id: 'sch_f3',
          startTime: '16:00',
          endTime: '17:30',
          title: 'Maker Market & Acoustic Opener Sets',
          owner: 'Entertainment Chair',
          location: 'Quad Stage',
          notes: 'Two 35-minute sets with 20-minute audio changeover.',
          category: 'Program',
        },
        {
          id: 'sch_f4',
          startTime: '17:30',
          endTime: '19:30',
          title: 'Food Truck Dinner Window & Sunset Headliner',
          owner: 'Stage Manager',
          location: 'Main Quad',
          notes: 'String lights activate at 18:15; hydration station restocked.',
          category: 'Catering',
        },
      ],
      budgetSplit: [
        {
          id: 'bud_f1',
          category: 'Food',
          item: 'Prepaid Food Truck Vouchers & Hydration Stations (350 guests)',
          estimatedCost: 4200,
          notes: 'Fixed-cap voucher model prevents runaway catering bills.',
        },
        {
          id: 'bud_f2',
          category: 'Tech/AV',
          item: 'Outdoor PA, stage lighting & quiet inverter generator',
          estimatedCost: 2200,
          notes: 'Includes weatherproof tarps for mixer console.',
        },
        {
          id: 'bud_f3',
          category: 'Program',
          item: 'Student band stipends & maker booth canopy rentals',
          estimatedCost: 1400,
          notes: '10 pop-up canopies with sandbag weights.',
        },
        {
          id: 'bud_f4',
          category: 'Decor',
          item: 'Warm festoon string lights, compostable signage & wristbands',
          estimatedCost: 750,
          notes: 'Reusable string lights stored for future campus events.',
        },
        {
          id: 'bud_f5',
          category: 'Contingency',
          item: 'Weather & facility overtime contingency (10%)',
          estimatedCost: 950,
          notes: 'Covers Student Union rain-plan transition if needed.',
        },
      ],
      checklist: [
        {
          id: 'chk_f1',
          phase: 'Pre-event',
          task: 'Reserve Student Union Ballroom as official rain-plan backup',
          deadline: '2026-04-01',
          owner: 'Events Director',
          completed: true,
        },
        {
          id: 'chk_f2',
          phase: 'Pre-event',
          task: 'Confirm campus electrical drop and ADA cable-ramp inventory',
          deadline: '2026-04-15',
          owner: 'Campus Ops',
          completed: false,
        },
        {
          id: 'chk_f3',
          phase: 'Day-of',
          task: 'Verify sandbag weights (40 lbs per leg) on all 10 maker canopies',
          deadline: '2026-04-25 15:00',
          owner: 'Safety Volunteer',
          completed: false,
        },
        {
          id: 'chk_f4',
          phase: 'Post-event',
          task: 'Conduct quad sweep & settle final food truck voucher counts',
          deadline: '2026-04-26',
          owner: 'Treasurer',
          completed: false,
        },
      ],
      agentAuditLogs: [
        {
          id: 'aud_f1',
          severity: 'high',
          area: 'Operations',
          issueDetected: 'Outdoor quad plan lacked an indoor rain fallback and wind-anchoring spec for pop-up canopies.',
          resolutionApplied: 'Added Student Union Ballroom backup reservation task and 40-lb canopy sandbag inspection prior to gates opening.',
          status: 'resolved',
          timestamp: now,
        },
      ],
      approvalBadgeText: 'Ready to Go!',
      updatedAt: now,
    },
  ];

  const chatMessages: ChatMessage[] = [
    {
      id: 'msg_1',
      eventId: event1Id,
      sender: 'mastermind',
      message: 'Great choice! With $154.17 per guest across 120 attendees, we focused on clear room transitions, welcoming espresso check-in, and dietary-friendly catering.',
      timestamp: now,
    },
    {
      id: 'msg_2',
      eventId: event1Id,
      sender: 'devils_advocate',
      message: 'Quick catch! The first draft only left 15 minutes for 120 guests to check in and missed dedicated staff for allergen-safe plating. We opened up check-in to 40 minutes and tucked away an 11% backup fund.',
      timestamp: now,
    },
    {
      id: 'msg_3',
      eventId: event1Id,
      sender: 'workhorse',
      message: 'Your summit plan is polished and ready! Tell me anytime if your guest count changes, you want to push back the start time, or you need to rebalance the budget.',
      timestamp: now,
    },
  ];

  return { users: [demoUser], events, eventPlans, chatMessages };
}

function readDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedDatabase();
    writeDb(seed);
    return seed;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw) as DatabaseSchema;
}

function writeDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function toPublicUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...profile } = user;
  return profile;
}

export function findUserByEmail(email: string): StoredUser | undefined {
  const db = readDb();
  return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function findUserById(id: string): StoredUser | undefined {
  const db = readDb();
  return db.users.find((u) => u.id === id);
}

export function createUser(name: string, email: string, passwordHash: string): StoredUser {
  const db = readDb();
  const user: StoredUser = {
    id: `user_${crypto.randomUUID()}`,
    name,
    email: email.toLowerCase(),
    passwordHash,
    preferences: { defaultCurrency: 'USD' },
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  writeDb(db);
  return user;
}

export function listUserEvents(userId: string): EventRecord[] {
  const db = readDb();
  return db.events
    .filter((e) => e.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getEventWorkspace(eventId: string, userId: string): EventWorkspaceData | null {
  const db = readDb();
  const event = db.events.find((e) => e.id === eventId && e.userId === userId);
  if (!event) return null;
  const plan = db.eventPlans.find((p) => p.eventId === eventId);
  if (!plan) return null;
  const messages = db.chatMessages
    .filter((m) => m.eventId === eventId)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  return { event, plan, messages };
}

export function saveNewEventWorkspace(
  event: EventRecord,
  plan: EventPlan,
  initialMessages: ChatMessage[],
): void {
  const db = readDb();
  db.events.push(event);
  db.eventPlans.push(plan);
  db.chatMessages.push(...initialMessages);
  writeDb(db);
}

export function updateEventWorkspace(
  eventId: string,
  userId: string,
  updates: {
    eventPatch?: Partial<EventRecord>;
    planPatch?: Partial<EventPlan>;
    newMessages?: ChatMessage[];
  },
): EventWorkspaceData | null {
  const db = readDb();
  const eventIdx = db.events.findIndex((e) => e.id === eventId && e.userId === userId);
  if (eventIdx === -1) return null;

  const planIdx = db.eventPlans.findIndex((p) => p.eventId === eventId);
  if (planIdx === -1) return null;

  const now = new Date().toISOString();
  if (updates.eventPatch) {
    db.events[eventIdx] = {
      ...db.events[eventIdx],
      ...updates.eventPatch,
      id: eventId,
      userId,
      updatedAt: now,
    };
  }
  if (updates.planPatch) {
    db.eventPlans[planIdx] = {
      ...db.eventPlans[planIdx],
      ...updates.planPatch,
      eventId,
      updatedAt: now,
    };
  }
  if (updates.newMessages && updates.newMessages.length > 0) {
    db.chatMessages.push(...updates.newMessages);
  }

  writeDb(db);

  const messages = db.chatMessages
    .filter((m) => m.eventId === eventId)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  return {
    event: db.events[eventIdx],
    plan: db.eventPlans[planIdx],
    messages,
  };
}

export function deleteEventWorkspace(eventId: string, userId: string): boolean {
  const db = readDb();
  const exists = db.events.some((e) => e.id === eventId && e.userId === userId);
  if (!exists) return false;
  db.events = db.events.filter((e) => !(e.id === eventId && e.userId === userId));
  db.eventPlans = db.eventPlans.filter((p) => p.eventId !== eventId);
  db.chatMessages = db.chatMessages.filter((m) => m.eventId !== eventId);
  writeDb(db);
  return true;
}
