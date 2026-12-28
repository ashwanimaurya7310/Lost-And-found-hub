import { NextResponse } from 'next/server';
import { serverDb } from '@/lib/server-db';
import type { CampusEvent, EventCategory, EventStatus } from '@/lib/events-store';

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
const textFields = [
  'title',
  'description',
  'eventDate',
  'eventTime',
  'venue',
  'coordinatorName',
  'coordinatorContact',
  'passRequirements',
  'additionalInfo',
  'paymentUpiId',
  'paymentPayeeName',
  'paymentQrUrl',
] as const;

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Invalid event update.' },
        { status: 400 }
      );
    }
    const updates: Partial<Omit<CampusEvent, 'id' | 'createdAt' | 'createdByAdminEmail'>> = {};

    for (const field of textFields) {
      if (field in body) {
        if (typeof body[field] !== 'string') {
          return NextResponse.json(
            { success: false, error: `Invalid ${field}.` },
            { status: 400 }
          );
        }
        updates[field] =
          field === 'title' ||
          field === 'venue' ||
          field === 'paymentUpiId' ||
          field === 'paymentPayeeName'
            ? body[field].trim()
            : body[field];
      }
    }

    if ('entryFee' in body) {
      const fee = Number(body.entryFee);
      if (!Number.isFinite(fee) || fee < 0) {
        return NextResponse.json(
          { success: false, error: 'Invalid entry fee.' },
          { status: 400 }
        );
      }
      updates.entryFee = Math.round(fee * 100) / 100;
    }

    if ('category' in body) {
      if (!eventCategories.includes(body.category)) {
        return NextResponse.json(
          { success: false, error: 'Invalid event category.' },
          { status: 400 }
        );
      }
      updates.category = body.category;
    }
    if ('status' in body) {
      if (!eventStatuses.includes(body.status)) {
        return NextResponse.json(
          { success: false, error: 'Invalid event status.' },
          { status: 400 }
        );
      }
      updates.status = body.status;
    }
    if ('maxParticipants' in body) {
      if (!Number.isSafeInteger(body.maxParticipants) || body.maxParticipants < 0) {
        return NextResponse.json(
          { success: false, error: 'Invalid participant limit.' },
          { status: 400 }
        );
      }
      updates.maxParticipants = body.maxParticipants;
    }
    if ('allowRemote' in body) {
      if (typeof body.allowRemote !== 'boolean') {
        return NextResponse.json(
          { success: false, error: 'Invalid remote participation setting.' },
          { status: 400 }
        );
      }
      updates.allowRemote = body.allowRemote;
    }

    const updated = serverDb.updateEvent(id, updates);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Event not found.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, event: updated });
  } catch (error) {
    console.error('API Error in PATCH /api/events/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update event.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const deleted = serverDb.deleteEvent(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Event not found.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API Error in DELETE /api/events/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete event.' },
      { status: 500 }
    );
  }
}
