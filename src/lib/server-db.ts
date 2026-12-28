import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import type { Item, Claim, StudentRecord } from './types';
import type {
  ApplicationStatus,
  CampusEvent,
  EventApplication,
  PaymentStatus,
} from './events-store';

const DATA_DIR = path.join(process.cwd(), 'data');
const ITEMS_FILE = path.join(DATA_DIR, 'items.json');
const CLAIMS_FILE = path.join(DATA_DIR, 'claims.json');
const STUDENTS_FILE = path.join(DATA_DIR, 'students.json');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');
const EVENT_APPLICATIONS_FILE = path.join(DATA_DIR, 'event-applications.json');

const initialDefaultStudents: StudentRecord[] = [
  {
    id: 'student-demo-1',
    name: 'Aarav Sharma',
    email: 'student@ashoka.com',
    phone: '+91 98765 43210',
    studentId: 'ASHOKA-2024-001',
    password: 'Admin',
    registeredAt: '2024-09-01T00:00:00.000Z',
  },
];

function ensureDirectoryAndFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(ITEMS_FILE)) {
    fs.writeFileSync(ITEMS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }

  if (!fs.existsSync(CLAIMS_FILE)) {
    fs.writeFileSync(CLAIMS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }

  if (!fs.existsSync(STUDENTS_FILE)) {
    fs.writeFileSync(STUDENTS_FILE, JSON.stringify(initialDefaultStudents, null, 2), 'utf-8');
  }

  if (!fs.existsSync(EVENTS_FILE)) {
    fs.writeFileSync(EVENTS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }

  if (!fs.existsSync(EVENT_APPLICATIONS_FILE)) {
    fs.writeFileSync(EVENT_APPLICATIONS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
}

// Server Database Helpers
export const serverDb = {
  getEvents(): CampusEvent[] {
    ensureDirectoryAndFiles();
    return JSON.parse(fs.readFileSync(EVENTS_FILE, 'utf-8')) as CampusEvent[];
  },

  addEvent(event: Omit<CampusEvent, 'id' | 'createdAt'>): CampusEvent {
    const created: CampusEvent = {
      ...event,
      id: `event_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: Date.now(),
    };
    const events = this.getEvents();
    fs.writeFileSync(EVENTS_FILE, JSON.stringify([created, ...events], null, 2), 'utf-8');
    return created;
  },

  updateEvent(
    id: string,
    updates: Partial<Omit<CampusEvent, 'id' | 'createdAt' | 'createdByAdminEmail'>>
  ): CampusEvent | null {
    const events = this.getEvents();
    const index = events.findIndex((event) => event.id === id);
    if (index === -1) return null;

    events[index] = { ...events[index], ...updates };
    fs.writeFileSync(EVENTS_FILE, JSON.stringify(events, null, 2), 'utf-8');
    return events[index];
  },

  deleteEvent(id: string): boolean {
    const events = this.getEvents();
    const remaining = events.filter((event) => event.id !== id);
    if (remaining.length === events.length) return false;

    const applications = this.getEventApplications().filter(
      (application) => application.eventId !== id
    );
    fs.writeFileSync(EVENTS_FILE, JSON.stringify(remaining, null, 2), 'utf-8');
    fs.writeFileSync(
      EVENT_APPLICATIONS_FILE,
      JSON.stringify(applications, null, 2),
      'utf-8'
    );
    return true;
  },

  getEventApplications(): EventApplication[] {
    ensureDirectoryAndFiles();
    return JSON.parse(
      fs.readFileSync(EVENT_APPLICATIONS_FILE, 'utf-8')
    ) as EventApplication[];
  },

  addEventApplication(
    application: Omit<EventApplication, 'id' | 'appliedAt' | 'status'>
  ): EventApplication {
    const event = this.getEvents().find((candidate) => candidate.id === application.eventId);
    if (!event) throw new Error('This event is no longer available.');
    if (event.status !== 'upcoming' && event.status !== 'ongoing') {
      throw new Error('Applications for this event are closed.');
    }
    if (application.participationType === 'remote' && !event.allowRemote) {
      throw new Error('Remote participation is not available for this event.');
    }

    const applications = this.getEventApplications();
    const normalizedEmail = application.studentEmail.trim().toLowerCase();
    if (
      applications.some(
        (existing) =>
          existing.eventId === application.eventId &&
          existing.studentEmail.trim().toLowerCase() === normalizedEmail
      )
    ) {
      throw new Error('You have already applied to this event.');
    }

    const eventFee = typeof event.entryFee === 'number' && event.entryFee > 0 ? event.entryFee : 0;
    if (eventFee > 0) {
      if (!application.paymentMethod || !application.paymentReference?.trim()) {
        throw new Error('Payment is required for this event before submitting your application.');
      }
    }

    const id = createHash('sha256')
      .update(`${application.eventId}\0${normalizedEmail}`)
      .digest('hex');
    const created: EventApplication = {
      ...application,
      id,
      paymentStatus:
        eventFee > 0
          ? application.paymentStatus === 'verified'
            ? 'verified'
            : 'pending_verification'
          : 'not_required',
      paymentAmount: eventFee,
      ...(eventFee > 0 && !application.paidAt ? { paidAt: new Date().toISOString() } : {}),
      status: 'pending',
      appliedAt: new Date().toISOString(),
    };
    fs.writeFileSync(
      EVENT_APPLICATIONS_FILE,
      JSON.stringify([created, ...applications], null, 2),
      'utf-8'
    );
    return created;
  },

  updateEventApplication(
    id: string,
    status: ApplicationStatus,
    adminFeedback?: string,
    paymentStatus?: PaymentStatus
  ): EventApplication | null {
    const applications = this.getEventApplications();
    const index = applications.findIndex((application) => application.id === id);
    if (index === -1) return null;

    const existing = applications[index];
    const nextPaymentStatus =
      paymentStatus !== undefined
        ? paymentStatus
        : status === 'approved' && existing.paymentStatus === 'pending_verification'
        ? 'verified'
        : existing.paymentStatus;

    applications[index] = {
      ...existing,
      status,
      ...(adminFeedback !== undefined ? { adminFeedback } : {}),
      ...(nextPaymentStatus !== undefined ? { paymentStatus: nextPaymentStatus } : {}),
    };
    fs.writeFileSync(
      EVENT_APPLICATIONS_FILE,
      JSON.stringify(applications, null, 2),
      'utf-8'
    );
    return applications[index];
  },

  getItems(): Item[] {
    try {
      ensureDirectoryAndFiles();
      const raw = fs.readFileSync(ITEMS_FILE, 'utf-8');
      return JSON.parse(raw) as Item[];
    } catch (err) {
      console.error('Error reading items from server DB:', err);
      return [];
    }
  },

  saveItems(items: Item[]): void {
    try {
      ensureDirectoryAndFiles();
      fs.writeFileSync(ITEMS_FILE, JSON.stringify(items, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving items to server DB:', err);
    }
  },

  addItem(newItem: Item): Item {
    const items = this.getItems();
    const updated = [newItem, ...items];
    this.saveItems(updated);
    return newItem;
  },

  updateItem(id: string, updates: Partial<Item>): Item | null {
    const items = this.getItems();
    const idx = items.findIndex((i) => String(i.id) === String(id));
    if (idx === -1) return null;
    const updated = { ...items[idx], ...updates };
    items[idx] = updated;
    this.saveItems(items);
    return updated;
  },

  deleteItem(id: string): boolean {
    const items = this.getItems();
    const filtered = items.filter((i) => String(i.id) !== String(id));
    if (filtered.length === items.length) return false;
    this.saveItems(filtered);
    return true;
  },

  getClaims(): Claim[] {
    try {
      ensureDirectoryAndFiles();
      const raw = fs.readFileSync(CLAIMS_FILE, 'utf-8');
      return JSON.parse(raw) as Claim[];
    } catch (err) {
      console.error('Error reading claims from server DB:', err);
      return [];
    }
  },

  saveClaims(claims: Claim[]): void {
    try {
      ensureDirectoryAndFiles();
      fs.writeFileSync(CLAIMS_FILE, JSON.stringify(claims, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving claims to server DB:', err);
    }
  },

  addClaim(newClaim: Claim): Claim {
    const claims = this.getClaims();
    const updated = [newClaim, ...claims];
    this.saveClaims(updated);
    return newClaim;
  },

  updateClaim(id: string, updates: Partial<Claim>): Claim | null {
    const claims = this.getClaims();
    const idx = claims.findIndex((c) => String(c.id) === String(id));
    if (idx === -1) return null;
    const updated = { ...claims[idx], ...updates };
    claims[idx] = updated;
    this.saveClaims(claims);
    return updated;
  },

  getStudents(): StudentRecord[] {
    try {
      ensureDirectoryAndFiles();
      const raw = fs.readFileSync(STUDENTS_FILE, 'utf-8');
      return JSON.parse(raw) as StudentRecord[];
    } catch (err) {
      console.error('Error reading students from server DB:', err);
      return initialDefaultStudents;
    }
  },

  saveStudents(students: StudentRecord[]): void {
    try {
      ensureDirectoryAndFiles();
      fs.writeFileSync(STUDENTS_FILE, JSON.stringify(students, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving students to server DB:', err);
    }
  },

  addStudent(student: StudentRecord): StudentRecord {
    const students = this.getStudents();
    const updated = [student, ...students];
    this.saveStudents(updated);
    return student;
  },

  updateStudent(email: string, updates: Partial<StudentRecord>): StudentRecord | null {
    const students = this.getStudents();
    const idx = students.findIndex(
      (s) => s.email.toLowerCase() === email.toLowerCase()
    );
    if (idx === -1) return null;
    const updated = { ...students[idx], ...updates };
    students[idx] = updated;
    this.saveStudents(students);
    return updated;
  },
};
