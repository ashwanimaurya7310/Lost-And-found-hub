import { NextResponse } from 'next/server';
import { serverDb } from '@/lib/server-db';
import type { PaymentMethod } from '@/lib/events-store';

export const dynamic = 'force-dynamic';

const validPaymentMethods: PaymentMethod[] = [
  'qr',
  'gpay',
  'phonepe',
  'paytm',
  'upi_id',
  'card',
  'netbanking',
];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Invalid event application.' },
        { status: 400 }
      );
    }
    const requiredFields = [
      'eventId',
      'studentEmail',
      'studentName',
      'studentId',
      'phone',
      'participationType',
      'statement',
    ] as const;
    if (
      requiredFields.some((field) => typeof body[field] !== 'string') ||
      !body.eventId.trim() ||
      !body.studentEmail.trim() ||
      !body.studentName.trim() ||
      !body.statement.trim() ||
      !['physical', 'remote'].includes(body.participationType)
    ) {
      return NextResponse.json(
        { success: false, error: 'Please complete all required application fields.' },
        { status: 400 }
      );
    }
    if (
      ('performanceProofUrl' in body && typeof body.performanceProofUrl !== 'string') ||
      ('performanceProofName' in body && typeof body.performanceProofName !== 'string') ||
      ('paymentProofUrl' in body && typeof body.paymentProofUrl !== 'string') ||
      ('paymentProofName' in body && typeof body.paymentProofName !== 'string')
    ) {
      return NextResponse.json(
        { success: false, error: 'Invalid attachment.' },
        { status: 400 }
      );
    }
    if (
      'paymentMethod' in body &&
      body.paymentMethod !== undefined &&
      !validPaymentMethods.includes(body.paymentMethod)
    ) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment method.' },
        { status: 400 }
      );
    }
    if (
      'paymentReference' in body &&
      body.paymentReference !== undefined &&
      typeof body.paymentReference !== 'string'
    ) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment reference.' },
        { status: 400 }
      );
    }

    const application = serverDb.addEventApplication({
      eventId: body.eventId.trim(),
      studentEmail: body.studentEmail.trim(),
      studentName: body.studentName.trim(),
      studentId: body.studentId.trim(),
      phone: body.phone.trim(),
      participationType: body.participationType,
      statement: body.statement.trim(),
      ...(body.performanceProofUrl
        ? { performanceProofUrl: body.performanceProofUrl }
        : {}),
      ...(body.performanceProofName
        ? { performanceProofName: body.performanceProofName }
        : {}),
      ...(body.paymentMethod ? { paymentMethod: body.paymentMethod } : {}),
      ...(typeof body.paymentReference === 'string' && body.paymentReference.trim()
        ? { paymentReference: body.paymentReference.trim() }
        : {}),
      ...(typeof body.paymentAmount === 'number' && Number.isFinite(body.paymentAmount)
        ? { paymentAmount: body.paymentAmount }
        : {}),
      ...(body.paymentProofUrl ? { paymentProofUrl: body.paymentProofUrl } : {}),
      ...(body.paymentProofName ? { paymentProofName: body.paymentProofName } : {}),
    });
    return NextResponse.json({ success: true, application }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === 'You have already applied to this event.') {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 409 }
      );
    }
    if (
      error instanceof Error &&
      error.message === 'Payment is required for this event before submitting your application.'
    ) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }
    if (
      error instanceof Error &&
      [
        'Applications for this event are closed.',
        'Remote participation is not available for this event.',
      ].includes(error.message)
    ) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 409 }
      );
    }
    if (error instanceof Error && error.message === 'This event is no longer available.') {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 404 }
      );
    }
    console.error('API Error in POST /api/events/applications:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to submit your application.' },
      { status: 500 }
    );
  }
}
