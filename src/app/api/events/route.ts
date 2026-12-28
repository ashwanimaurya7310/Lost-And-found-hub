import { NextResponse } from 'next/server';
import { serverDb } from '@/lib/server-db';
import type { EventCategory, EventStatus } from '@/lib/events-store';

export const dynamic = 'force-dynamic';

const eventCategories: EventCategory[] = [
  'sports',
  'cultural',
  'academic',
  'workshop',
  'fest',
  'other',
];
const eventStatuses: EventStatus[] = ['upcoming', 'ongoing', 'completed', 'cancelled'];

export async function GET() {
  try {
    const events = serverDb.getEvents();
    const applications = serverDb.getEventApplications();
    return NextResponse.json({ success: true, events, applications });
  } catch (error) {
    console.error('API Error in GET /api/events:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load event updates.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Invalid event update.' },
        { status: 400 }
      );
    }
    if (
      typeof body.title !== 'string' ||
      !body.title.trim() ||
      typeof body.eventDate !== 'string' ||
      !body.eventDate ||
      typeof body.venue !== 'string' ||
      !body.venue.trim()
    ) {
      return NextResponse.json(
        { success: false, error: 'Title, date, and venue are required.' },
        { status: 400 }
      );
    }

    const rawFee = Number(body.entryFee);
    const entryFee = Number.isFinite(rawFee) && rawFee > 0 ? Math.round(rawFee * 100) / 100 : 0;

    const event = serverDb.addEvent({
      title: body.title.trim(),
      description: typeof body.description === 'string' ? body.description.trim() : '',
      category: eventCategories.includes(body.category) ? body.category : 'other',
      status: eventStatuses.includes(body.status) ? body.status : 'upcoming',
      eventDate: body.eventDate,
      eventTime: typeof body.eventTime === 'string' ? body.eventTime : '',
      venue: body.venue.trim(),
      coordinatorName: typeof body.coordinatorName === 'string' ? body.coordinatorName : '',
      coordinatorContact:
        typeof body.coordinatorContact === 'string' ? body.coordinatorContact : '',
      passRequirements:
        typeof body.passRequirements === 'string' ? body.passRequirements : '',
      additionalInfo: typeof body.additionalInfo === 'string' ? body.additionalInfo : '',
      maxParticipants:
        Number.isSafeInteger(body.maxParticipants) && body.maxParticipants > 0
          ? body.maxParticipants
          : 0,
      allowRemote: body.allowRemote === true,
      entryFee,
      paymentUpiId: typeof body.paymentUpiId === 'string' ? body.paymentUpiId.trim() : '',
      paymentPayeeName:
        typeof body.paymentPayeeName === 'string' ? body.paymentPayeeName.trim() : '',
      paymentQrUrl: typeof body.paymentQrUrl === 'string' ? body.paymentQrUrl : '',
      createdByAdminEmail:
        typeof body.createdByAdminEmail === 'string' ? body.createdByAdminEmail : '',
    });

    return NextResponse.json({ success: true, event }, { status: 201 });
  } catch (error) {
    console.error('API Error in POST /api/events:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to post event update.' },
      { status: 500 }
    );
  }
}
