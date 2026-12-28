import { NextResponse } from 'next/server';
import { serverDb } from '@/lib/server-db';
import type { ApplicationStatus, PaymentStatus } from '@/lib/events-store';

export const dynamic = 'force-dynamic';

const applicationStatuses: ApplicationStatus[] = ['pending', 'approved', 'rejected'];
const paymentStatuses: PaymentStatus[] = [
  'not_required',
  'pending_verification',
  'verified',
  'rejected',
];

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Invalid application update.' },
        { status: 400 }
      );
    }
    if (
      !applicationStatuses.includes(body.status) ||
      (body.adminFeedback !== undefined && typeof body.adminFeedback !== 'string') ||
      (body.paymentStatus !== undefined && !paymentStatuses.includes(body.paymentStatus))
    ) {
      return NextResponse.json(
        { success: false, error: 'Invalid application update.' },
        { status: 400 }
      );
    }

    const application = serverDb.updateEventApplication(
      id,
      body.status,
      body.adminFeedback,
      body.paymentStatus
    );
    if (!application) {
      return NextResponse.json(
        { success: false, error: 'Application not found.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, application });
  } catch (error) {
    console.error('API Error in PATCH /api/events/applications/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update application.' },
      { status: 500 }
    );
  }
}
