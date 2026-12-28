'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useItems } from '@/lib/items-store';
import {
  useEventsStore,
  type CampusEvent,
  type EventCategory,
  type EventApplication,
  type PaymentMethod,
  type QAMessage,
} from '@/lib/events-store';
import {
  EventPaymentStep,
  PAYMENT_METHOD_LABELS,
} from '@/components/event-payment-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
  Trophy,
  Calendar,
  MapPin,
  Clock,
  Users,
  Wifi,
  MessageSquare,
  Send,
  ArrowLeft,
  FileText,
  Upload,
  CheckCircle2,
  XCircle,
  Clock3,
  Star,
  Ticket,
  UserCheck,
  Info,
  ShieldCheck,
  Sparkles,
  Bell,
  ClipboardList,
  IndianRupee,
  CreditCard,
} from 'lucide-react';

// ─────────────── helpers ───────────────────────────────────────────────────

const CATEGORY_LABELS: Record<EventCategory, string> = {
  sports: '🏆 Sports',
  cultural: '🎭 Cultural',
  academic: '📚 Academic',
  workshop: '🔧 Workshop',
  fest: '🎉 Fest',
  other: '📋 Other',
};

const CATEGORY_COLORS: Record<EventCategory, string> = {
  sports: 'bg-orange-500/15 text-orange-700 border-orange-500/30',
  cultural: 'bg-purple-500/15 text-purple-700 border-purple-500/30',
  academic: 'bg-blue-500/15 text-blue-700 border-blue-500/30',
  workshop: 'bg-teal-500/15 text-teal-700 border-teal-500/30',
  fest: 'bg-pink-500/15 text-pink-700 border-pink-500/30',
  other: 'bg-slate-500/15 text-slate-700 border-slate-500/30',
};

const STATUS_CONFIG = {
  upcoming: { label: 'Upcoming', class: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30' },
  ongoing: { label: 'Ongoing Now', class: 'bg-amber-500/15 text-amber-700 border-amber-500/30' },
  completed: { label: 'Completed', class: 'bg-slate-500/15 text-slate-600 border-slate-500/30' },
  cancelled: { label: 'Cancelled', class: 'bg-red-500/15 text-red-700 border-red-500/30' },
};

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─────────────── Apply Dialog ─────────────────────────────────────────────────

interface ApplyDialogProps {
  event: CampusEvent;
  studentEmail: string;
  studentName: string;
  studentId: string;
  phone: string;
  onApply: (app: Omit<EventApplication, 'id' | 'appliedAt' | 'status'>) => Promise<EventApplication>;
  onClose: () => void;
}

function ApplyDialog({
  event,
  studentEmail,
  studentName,
  studentId,
  phone,
  onApply,
  onClose,
}: ApplyDialogProps) {
  const [step, setStep] = useState<'form' | 'payment'>('form');
  const [participationType, setParticipationType] = useState<'physical' | 'remote'>('physical');
  const [statement, setStatement] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const entryFee = typeof event.entryFee === 'number' && event.entryFee > 0 ? event.entryFee : 0;
  const hasFee = entryFee > 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Max file size is 5 MB.', variant: 'destructive' });
      return;
    }
    setProofFile(file);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => setProofPreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setProofPreview('');
    }
  };

  const encodePerformanceProof = async () => {
    if (!proofFile) return { proofUrl: '', proofName: '' };
    const reader = new FileReader();
    const proofUrl = await new Promise<string>((res) => {
      reader.onload = (ev) => res(ev.target?.result as string);
      reader.readAsDataURL(proofFile);
    });
    return { proofUrl, proofName: proofFile.name };
  };

  const submitApplication = async (payment?: {
    paymentMethod: PaymentMethod;
    paymentAmount: number;
    paymentReference: string;
    paymentProofUrl?: string;
    paymentProofName?: string;
  }) => {
    setLoading(true);
    try {
      const { proofUrl, proofName } = await encodePerformanceProof();

      await onApply({
        eventId: event.id,
        studentEmail,
        studentName,
        studentId,
        phone,
        participationType,
        statement: statement.trim(),
        performanceProofUrl: proofUrl || undefined,
        performanceProofName: proofName || undefined,
        ...(payment
          ? {
              paymentMethod: payment.paymentMethod,
              paymentAmount: payment.paymentAmount,
              paymentReference: payment.paymentReference,
              paymentProofUrl: payment.paymentProofUrl,
              paymentProofName: payment.paymentProofName,
            }
          : {}),
      });

      toast({
        title: payment ? '✅ Payment & Application Submitted!' : '✅ Application Submitted!',
        description: payment
          ? `Your ₹${payment.paymentAmount} payment (Ref: ${payment.paymentReference}) and registration for "${event.title}" have been received.`
          : `Your application for "${event.title}" has been submitted. The faculty coordinator will review it shortly.`,
      });
      onClose();
    } catch (error) {
      toast({
        title: 'Application failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFormContinue = async () => {
    if (!statement.trim()) {
      toast({ title: 'Statement required', description: 'Please write a short statement.', variant: 'destructive' });
      return;
    }
    if (hasFee) {
      setStep('payment');
      return;
    }
    await submitApplication();
  };

  if (step === 'payment' && hasFee) {
    return (
      <EventPaymentStep
        event={event}
        studentName={studentName}
        studentId={studentId}
        submitting={loading}
        onBack={() => setStep('form')}
        onConfirmPayment={submitApplication}
      />
    );
  }

  return (
    <div className="space-y-5">
      {hasFee && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-emerald-800 flex items-center gap-1.5">
            <IndianRupee className="w-3.5 h-3.5" />
            Participation Fee: ₹{entryFee}
          </span>
          <Badge variant="outline" className="text-[11px] bg-background">
            Step 1 of 2 · Fill Form
          </Badge>
        </div>
      )}

      {/* Event pass requirements box */}
      {event.passRequirements && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 space-y-1">
          <div className="flex items-center gap-2 text-amber-700 font-semibold text-sm">
            <Ticket className="w-4 h-4" />
            Pass Requirements
          </div>
          <p className="text-xs text-amber-800/80 leading-relaxed">{event.passRequirements}</p>
        </div>
      )}

      {/* Participation type */}
      {event.allowRemote && (
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Participation Type</label>
          <div className="grid grid-cols-2 gap-3">
            {(['physical', 'remote'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setParticipationType(type)}
                className={`rounded-xl border-2 p-3 text-sm font-medium transition-all ${
                  participationType === type
                    ? type === 'physical'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-violet-500 bg-violet-500/10 text-violet-700'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40'
                }`}
              >
                {type === 'physical' ? '🏟️ Physical Attendance' : '💻 Remote / Online'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Statement */}
      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground">
          Your Statement <span className="text-destructive">*</span>
        </label>
        <textarea
          value={statement}
          onChange={(e) => setStatement(e.target.value)}
          placeholder="Tell the faculty coordinator why you want to participate, any relevant experience, or how you plan to participate remotely…"
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm min-h-[100px] focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
        />
      </div>

      {/* Performance proof upload */}
      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground flex items-center gap-1">
          <Upload className="w-3.5 h-3.5" />
          Upload Performance Proof
          <span className="text-muted-foreground font-normal ml-1">(optional, max 5 MB)</span>
        </label>
        <p className="text-xs text-muted-foreground">
          For remote entries — upload a photo, video screenshot, certificate, or any relevant document showcasing your performance.
        </p>
        <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-all group">
          <input type="file" accept="image/*,video/*,.pdf,.doc,.docx" className="hidden" onChange={handleFileChange} />
          {proofFile ? (
            <div className="text-center px-3">
              {proofPreview ? (
                <img src={proofPreview} alt="preview" className="h-16 w-auto rounded-lg mx-auto object-cover mb-1" />
              ) : (
                <FileText className="w-8 h-8 text-primary mx-auto mb-1" />
              )}
              <p className="text-xs font-medium text-foreground truncate max-w-[200px]">{proofFile.name}</p>
            </div>
          ) : (
            <div className="text-center">
              <Upload className="w-6 h-6 text-muted-foreground group-hover:text-primary mx-auto mb-1 transition-colors" />
              <p className="text-xs text-muted-foreground">Click to browse or drag & drop</p>
            </div>
          )}
        </label>
      </div>

      {/* Coordinator info */}
      <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-1">
        <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <UserCheck className="w-3.5 h-3.5 text-primary" />
          Faculty Coordinator
        </p>
        <p className="text-xs text-muted-foreground">{event.coordinatorName}</p>
        <p className="text-xs text-primary font-medium">{event.coordinatorContact}</p>
      </div>

      <Button onClick={() => void handleFormContinue()} disabled={loading} className="w-full">
        {loading ? (
          'Submitting…'
        ) : hasFee ? (
          <span className="inline-flex items-center gap-1.5">
            <CreditCard className="w-4 h-4" />
            Continue to Payment (₹{entryFee})
          </span>
        ) : (
          'Submit Application'
        )}
      </Button>
    </div>
  );
}

// ─────────────── Event Detail Panel ──────────────────────────────────────────

interface EventDetailProps {
  event: CampusEvent;
  qaMessages: QAMessage[];
  applications: EventApplication[];
  currentUser: { email: string; name: string; studentId?: string; phone?: string } | null;
  onApply: (app: Omit<EventApplication, 'id' | 'appliedAt' | 'status'>) => Promise<EventApplication>;
  onPostQA: (msg: Omit<QAMessage, 'id' | 'createdAt'>) => void;
  onBack: () => void;
}

function EventDetailPanel({
  event,
  qaMessages,
  applications,
  currentUser,
  onApply,
  onPostQA,
  onBack,
}: EventDetailProps) {
  const [applyOpen, setApplyOpen] = useState(false);
  const [qaText, setQaText] = useState('');
  const { toast } = useToast();

  const eventQA = qaMessages.filter((q) => q.eventId === event.id);
  const topLevel = eventQA.filter((q) => !q.parentId);
  const replies = eventQA.filter((q) => !!q.parentId);

  const myApp = currentUser
    ? applications.find(
        (a) => a.eventId === event.id && a.studentEmail === currentUser.email
      )
    : null;

  const approvedCount = applications.filter(
    (a) => a.eventId === event.id && a.status === 'approved'
  ).length;

  const handlePostQA = () => {
    if (!currentUser) {
      toast({ title: 'Please sign in', description: 'You need to be logged in to ask a question.', variant: 'destructive' });
      return;
    }
    if (!qaText.trim()) return;
    onPostQA({
      eventId: event.id,
      authorRole: 'student',
      authorName: currentUser.name,
      authorEmail: currentUser.email,
      message: qaText.trim(),
    });
    setQaText('');
    toast({ title: 'Question posted!', description: 'The faculty coordinator will reply shortly.' });
  };

  const canApply =
    currentUser &&
    !myApp &&
    event.status !== 'cancelled' &&
    event.status !== 'completed';

  return (
    <div className="space-y-6">
      {/* Back */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Events
      </button>

      {/* Header */}
      <div
        className="rounded-2xl p-6 md:p-8 text-white shadow-lg relative overflow-hidden"
        style={{
          background:
            event.category === 'sports'
              ? 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)'
              : event.category === 'cultural'
              ? 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)'
              : event.category === 'academic'
              ? 'linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)'
              : event.category === 'fest'
              ? 'linear-gradient(135deg, #db2777 0%, #9d174d 100%)'
              : 'linear-gradient(135deg, #0369a1 0%, #0c4a6e 100%)',
        }}
      >
        <div className="absolute inset-0 opacity-10 pointer-events-none select-none flex items-end justify-end pr-4 pb-2">
          <span className="text-[120px] font-black leading-none">{CATEGORY_LABELS[event.category].split(' ')[0]}</span>
        </div>
        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap gap-2">
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-white/20 text-white border-white/30`}>
              {CATEGORY_LABELS[event.category]}
            </span>
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-white/20 text-white border-white/30`}>
              {STATUS_CONFIG[event.status].label}
            </span>
            {event.allowRemote && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-white/20 text-white border-white/30">
                <Wifi className="w-3 h-3" /> Remote OK
              </span>
            )}
            {typeof event.entryFee === 'number' && event.entryFee > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-white/20 text-white border-white/30">
                <IndianRupee className="w-3 h-3" />
                {`₹${event.entryFee} Fee`}
              </span>
            )}
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold">{event.title}</h2>
          <p className="text-white/80 text-sm leading-relaxed max-w-2xl">{event.description}</p>

          <div className="flex flex-wrap gap-4 pt-2 text-sm font-medium text-white/90">
            <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4" />{formatDate(event.eventDate)}</span>
            <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" />{event.eventTime}</span>
            <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" />{event.venue}</span>
            {event.maxParticipants > 0 && (
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                {approvedCount}/{event.maxParticipants} registered
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Info grid */}
      <div className="grid md:grid-cols-3 gap-4">
        {/* Coordinator */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-muted-foreground">
              <UserCheck className="w-4 h-4 text-primary" />Faculty Coordinator
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="font-semibold text-sm">{event.coordinatorName}</p>
            <p className="text-xs text-primary">{event.coordinatorContact}</p>
          </CardContent>
        </Card>

        {/* Pass Requirements */}
        <Card className="border shadow-sm border-amber-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-amber-700">
              <Ticket className="w-4 h-4" />Pass Requirements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground leading-relaxed">{event.passRequirements}</p>
          </CardContent>
        </Card>

        {/* Additional info */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-muted-foreground">
              <Info className="w-4 h-4 text-blue-500" />Additional Info
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground leading-relaxed">{event.additionalInfo || 'No additional information provided.'}</p>
          </CardContent>
        </Card>
      </div>

      {/* Application status */}
      {myApp && (
        <div
          className={`rounded-xl border p-4 flex items-center gap-4 ${
            myApp.status === 'approved'
              ? 'border-emerald-500/30 bg-emerald-500/8'
              : myApp.status === 'rejected'
              ? 'border-red-500/30 bg-red-500/8'
              : 'border-amber-500/30 bg-amber-500/8'
          }`}
        >
          {myApp.status === 'approved' ? (
            <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
          ) : myApp.status === 'rejected' ? (
            <XCircle className="w-7 h-7 text-red-600 shrink-0" />
          ) : (
            <Clock3 className="w-7 h-7 text-amber-600 shrink-0" />
          )}
          <div>
            <p className="font-semibold text-sm">
              {myApp.status === 'approved'
                ? '✅ Application Approved!'
                : myApp.status === 'rejected'
                ? '❌ Application Not Selected'
                : '⏳ Application Under Review'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Participation type: <strong>{myApp.participationType}</strong> •{' '}
              {myApp.performanceProofName && `Proof: ${myApp.performanceProofName} • `}
              Applied {new Date(myApp.appliedAt).toLocaleDateString('en-IN')}
            </p>
            {myApp.paymentAmount && myApp.paymentAmount > 0 && (
              <p className="text-xs mt-1 text-foreground">
                Payment: <strong>₹{myApp.paymentAmount}</strong> via{' '}
                <strong>
                  {myApp.paymentMethod ? PAYMENT_METHOD_LABELS[myApp.paymentMethod] : 'UPI'}
                </strong>
                {myApp.paymentReference ? ` • Ref: ${myApp.paymentReference}` : ''} •{' '}
                <span
                  className={
                    myApp.paymentStatus === 'verified'
                      ? 'text-emerald-700 font-semibold'
                      : myApp.paymentStatus === 'rejected'
                      ? 'text-red-700 font-semibold'
                      : 'text-amber-700 font-semibold'
                  }
                >
                  {myApp.paymentStatus === 'verified'
                    ? 'Payment Verified'
                    : myApp.paymentStatus === 'rejected'
                    ? 'Payment Issue'
                    : 'Payment Verification Pending'}
                </span>
              </p>
            )}
            {myApp.adminFeedback && (
              <p className="text-xs mt-1 p-2 rounded-lg bg-background/60 border border-border italic">
                Faculty note: "{myApp.adminFeedback}"
              </p>
            )}
          </div>
        </div>
      )}

      {/* Apply CTA */}
      {canApply && (
        <div className="rounded-xl border-2 border-primary/30 bg-primary/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-bold text-base">Ready to participate?</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {event.entryFee && event.entryFee > 0
                ? `Fill in the participation form and pay the ₹${event.entryFee} fee via QR, GPay, PhonePe, or card.`
                : event.allowRemote
                ? 'Physical & remote participation available. Submit your application to get enrolled.'
                : 'Submit your application to register for this event.'}
            </p>
          </div>
          <Button className="shrink-0" onClick={() => setApplyOpen(true)}>
            {event.entryFee && event.entryFee > 0
              ? `Register & Pay ₹${event.entryFee}`
              : 'Apply / Register Now'}
          </Button>
        </div>
      )}

      {!currentUser && (
        <div className="rounded-xl border border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
          <Link href="/" className="text-primary font-semibold hover:underline">Sign in</Link> to apply for this event or ask questions.
        </div>
      )}

      {/* Q&A Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-primary" />
          <h3 className="font-bold text-lg">Student Q&amp;A</h3>
          <Badge variant="outline" className="ml-1">{topLevel.length} questions</Badge>
        </div>
        <p className="text-xs text-muted-foreground -mt-2">
          Ask the faculty coordinator anything about this event — passes, requirements, participation details, etc.
        </p>

        {/* Ask a question */}
        {currentUser && (
          <div className="flex gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm shrink-0">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 flex gap-2">
              <Input
                placeholder="Ask a question about this event…"
                value={qaText}
                onChange={(e) => setQaText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handlePostQA()}
                className="flex-1"
              />
              <Button size="icon" onClick={handlePostQA} disabled={!qaText.trim()}>
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Q&A threads */}
        <div className="space-y-4">
          {topLevel.length === 0 ? (
            <div className="text-center py-8 border rounded-xl border-dashed text-muted-foreground text-sm">
              No questions yet. Be the first to ask!
            </div>
          ) : (
            topLevel.map((q) => {
              const qReplies = replies.filter((r) => r.parentId === q.id);
              return (
                <div key={q.id} className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                  {/* Question */}
                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground font-bold text-sm shrink-0">
                        {q.authorName.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{q.authorName}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">Student</span>
                          <span className="text-xs text-muted-foreground">{timeAgo(q.createdAt)}</span>
                        </div>
                        <p className="text-sm mt-1 leading-relaxed">{q.message}</p>
                      </div>
                    </div>
                  </div>

                  {/* Replies */}
                  {qReplies.map((r) => (
                    <div key={r.id} className="border-t border-border bg-primary/5 px-4 py-3">
                      <div className="flex items-start gap-3 ml-6">
                        <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-primary">{r.authorName}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary font-semibold">Faculty</span>
                            <span className="text-xs text-muted-foreground">{timeAgo(r.createdAt)}</span>
                          </div>
                          <p className="text-sm mt-1 leading-relaxed">{r.message}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Apply dialog */}
      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="w-5 h-5 text-primary" />
              Apply for: {event.title}
            </DialogTitle>
            <DialogDescription>
              Fill in the details below to register for this event. The faculty coordinator will review your application.
            </DialogDescription>
          </DialogHeader>
          {currentUser && (
            <ApplyDialog
              event={event}
              studentEmail={currentUser.email}
              studentName={currentUser.name}
              studentId={(currentUser as { studentId?: string }).studentId || ''}
              phone={(currentUser as { phone?: string }).phone || ''}
              onApply={onApply}
              onClose={() => setApplyOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─────────────── Announcement Card ───────────────────────────────────────────
// Replaces the old EventCard. Shows the event as a notice/announcement with
// a prominent Apply CTA rather than a browse-style card.

function AnnouncementCard({
  event,
  hasApplied,
  myApp,
  onApply,
  onViewDetail,
}: {
  event: CampusEvent;
  hasApplied: boolean;
  myApp?: EventApplication;
  onApply: () => void;
  onViewDetail: () => void;
}) {
  const myAppStatus = myApp?.status;
  const entryFee = typeof event.entryFee === 'number' && event.entryFee > 0 ? event.entryFee : 0;
  const gradientMap: Record<string, string> = {
    sports:   'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
    cultural: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)',
    academic: 'linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)',
    fest:     'linear-gradient(135deg, #db2777 0%, #9d174d 100%)',
    workshop: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
    other:    'linear-gradient(135deg, #0369a1 0%, #0c4a6e 100%)',
  };
  const gradient = gradientMap[event.category] ?? gradientMap.other;

  return (
    <div className="rounded-2xl overflow-hidden border shadow-md hover:shadow-xl transition-all duration-200 bg-card">
      {/* Coloured accent strip */}
      <div className="h-2 w-full" style={{ background: gradient }} />

      <div className="p-5 md:p-6 space-y-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2 flex-1 min-w-0">
            {/* Announcement badge */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 border border-amber-500/30">
              <Bell className="w-3 h-3" />
              Event Announced
            </div>
            <h3 className="text-lg md:text-xl font-extrabold text-foreground leading-tight">
              {event.title}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${CATEGORY_COLORS[event.category]}`}>
                {CATEGORY_LABELS[event.category]}
              </span>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_CONFIG[event.status].class}`}>
                {STATUS_CONFIG[event.status].label}
              </span>
              {event.allowRemote && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border bg-violet-500/10 text-violet-700 border-violet-500/25 flex items-center gap-1">
                  <Wifi className="w-2.5 h-2.5" /> Remote OK
                </span>
              )}
              {entryFee > 0 && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1 bg-emerald-500/10 text-emerald-700 border-emerald-500/30">
                  <IndianRupee className="w-2.5 h-2.5" />
                  {`Fee: ₹${entryFee}`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Description */}
        <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
          {event.description}
        </p>

        {/* Details grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{formatDate(event.eventDate)}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{event.eventTime}</span>
          </span>
          <span className="flex items-center gap-1.5 col-span-2 sm:col-span-1">
            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="truncate">{event.venue}</span>
          </span>
        </div>

        {/* Application status pill (if already applied) */}
        {hasApplied && (
          <div
            className={`rounded-xl border px-4 py-2.5 flex items-center gap-3 text-sm ${
              myAppStatus === 'approved'
                ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-700'
                : myAppStatus === 'rejected'
                ? 'border-red-500/30 bg-red-500/8 text-red-700'
                : 'border-amber-500/30 bg-amber-500/8 text-amber-700'
            }`}
          >
            {myAppStatus === 'approved' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : myAppStatus === 'rejected' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Clock3 className="w-4 h-4 shrink-0" />
            )}
            <div className="space-y-0.5">
              <span className="font-semibold block">
                {myAppStatus === 'approved'
                  ? 'Your application was approved!'
                  : myAppStatus === 'rejected'
                  ? 'Application not selected'
                  : 'Application under review'}
              </span>
              {myApp?.paymentAmount && myApp.paymentAmount > 0 && (
                <span className="text-xs opacity-90 block">
                  Paid ₹{myApp.paymentAmount} via{' '}
                  {myApp.paymentMethod ? PAYMENT_METHOD_LABELS[myApp.paymentMethod] : 'UPI'}
                  {myApp.paymentReference ? ` · Ref: ${myApp.paymentReference}` : ''}
                  {myApp.paymentStatus === 'verified'
                    ? ' (Verified)'
                    : myApp.paymentStatus === 'rejected'
                    ? ' (Payment rejected)'
                    : ' (Verification pending)'}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Action row */}
        <div className="flex items-center gap-3 pt-1">
          {!hasApplied &&
            event.status !== 'cancelled' &&
            event.status !== 'completed' && (
              <Button
                onClick={onApply}
                className="font-bold shadow-sm"
                style={{ background: gradient, color: '#fff', border: 'none' }}
              >
                <ClipboardList className="w-4 h-4 mr-1.5" />
                {entryFee > 0 ? `Apply & Pay ₹${entryFee}` : 'Apply to Participate'}
              </Button>
            )}
          <Button
            variant="outline"
            onClick={onViewDetail}
            className="text-xs"
          >
            View Details & Q&amp;A
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─────────────── Main Page ────────────────────────────────────────────────────

// ─────────────── Quick Apply Dialog wrapper (list-level) ─────────────────────
// Opens the apply form directly from the announcement card without navigating
// to the detail page first.

interface QuickApplyProps {
  event: CampusEvent | null;
  currentUser: { email: string; name: string; studentId?: string; phone?: string } | null;
  onApply: (app: Omit<EventApplication, 'id' | 'appliedAt' | 'status'>) => Promise<EventApplication>;
  onClose: () => void;
}

function QuickApplyModal({ event, currentUser, onApply, onClose }: QuickApplyProps) {
  if (!event) return null;
  return (
    <Dialog open={!!event} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Star className="w-5 h-5 text-primary" />
            Apply for: {event.title}
          </DialogTitle>
          <DialogDescription>
            Fill in the details below to register for this event. The faculty coordinator will review your application.
          </DialogDescription>
        </DialogHeader>
        {currentUser && (
          <ApplyDialog
            event={event}
            studentEmail={currentUser.email}
            studentName={currentUser.name}
            studentId={(currentUser as { studentId?: string }).studentId || ''}
            phone={(currentUser as { phone?: string }).phone || ''}
            onApply={onApply}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─────────────── Main Page ────────────────────────────────────────────────────

export default function EventsPage() {
  const { currentUser, adminUser } = useItems();
  const {
    events,
    applications,
    qaMessages,
    isLoaded,
    loadError,
    refresh,
    applyToEvent,
    postQAMessage,
  } = useEventsStore();

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [quickApplyEventId, setQuickApplyEventId] = useState<string | null>(null);

  const selectedEvent = useMemo(
    () => (selectedEventId ? events.find((e) => e.id === selectedEventId) : null),
    [selectedEventId, events]
  );

  const quickApplyEvent = useMemo(
    () => (quickApplyEventId ? events.find((e) => e.id === quickApplyEventId) : null),
    [quickApplyEventId, events]
  );

  // Only show events that are upcoming or ongoing (actively scheduled)
  const announcedEvents = useMemo(
    () => events.filter((e) => e.status === 'upcoming' || e.status === 'ongoing'),
    [events]
  );

  if (!isLoaded) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Loading Events…</span>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-xl text-center space-y-4">
        <h1 className="text-xl font-bold">Event updates are unavailable</h1>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <Button onClick={() => void refresh()}>Try again</Button>
      </div>
    );
  }

  // Detail view
  if (selectedEvent) {
    return (
      <div className="container mx-auto px-4 py-6 md:py-10 max-w-4xl">
        <EventDetailPanel
          event={selectedEvent}
          qaMessages={qaMessages}
          applications={applications}
          currentUser={currentUser}
          onApply={applyToEvent}
          onPostQA={postQAMessage}
          onBack={() => setSelectedEventId(null)}
        />
      </div>
    );
  }

  // Announcement board view
  return (
    <div className="container mx-auto px-4 py-6 md:py-10 max-w-5xl space-y-8">

      {/* Hero Banner */}
      <div
        className="rounded-2xl p-6 md:p-10 text-white shadow-xl relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #0c2568 0%, #1d4ed8 60%, #7c3aed 100%)' }}
      >
        <div className="absolute inset-0 pointer-events-none select-none opacity-10 flex items-end justify-end pr-6 pb-2">
          <span className="text-[160px] font-black leading-none">🏆</span>
        </div>
        <div className="absolute top-[-40px] right-[-40px] w-48 h-48 rounded-full bg-white/10 pointer-events-none" />
        <div className="relative z-10 space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Sports &amp; Events Connect
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">
            Campus Events &amp; Sports
          </h1>
          <p className="text-white/80 text-sm md:text-base leading-relaxed">
            When a faculty coordinator announces a new event or sport, it will appear here. You can then review the details and submit your application to participate.
          </p>
          {announcedEvents.length > 0 && (
            <div className="flex flex-wrap gap-3 pt-2 text-sm font-semibold">
              <span className="px-3 py-1 rounded-full bg-white/15">
                <Bell className="w-3.5 h-3.5 inline mr-1" />
                {announcedEvents.length} Event{announcedEvents.length !== 1 ? 's' : ''} Announced
              </span>
              {announcedEvents.filter(e => e.allowRemote).length > 0 && (
                <span className="px-3 py-1 rounded-full bg-white/15">
                  {announcedEvents.filter(e => e.allowRemote).length} Allow Remote Participation
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Admin notice — only show when there are events to manage */}
      {adminUser && !currentUser && announcedEvents.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 flex items-center gap-3 text-sm">
          <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
          <span className="text-amber-800">
            You&apos;re viewing as Admin. Go to the{' '}
            <Link href="/admin" className="font-bold text-amber-700 hover:underline">
              Admin Dashboard
            </Link>{' '}
            to create events, review applications, and reply to student questions.
          </span>
        </div>
      )}

      {/* ── Announced Events List ── */}
      {announcedEvents.length === 0 ? (
        // Empty state — no events announced yet; nothing interactive is shown
        <div className="py-20 flex flex-col items-center gap-5 text-center">
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center shadow-inner"
            style={{ background: 'linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)' }}
          >
            <Trophy className="w-10 h-10 text-indigo-400" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-foreground">No Events Announced Yet</h2>
            <p className="text-sm text-muted-foreground max-w-md">
              The faculty coordinator hasn&apos;t posted any upcoming games or events yet.
              Once an update is posted here, you&apos;ll be able to read the details and
              fill in a participation form to register.
            </p>
          </div>
          <div className="rounded-xl border border-dashed border-border bg-muted/20 px-6 py-4 text-xs text-muted-foreground max-w-sm text-center">
            <Bell className="w-4 h-4 mx-auto mb-1.5 text-muted-foreground/60" />
            Check back later — event announcements are posted by the admin when they are scheduled.
          </div>
        </div>
      ) : (
        // Events have been posted — show cards with participation form
        <div className="space-y-6">
          {/* Sign-in nudge — only shown when there are events to act on */}
          {!currentUser && !adminUser && (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-3 text-sm">
              <Info className="w-5 h-5 text-primary shrink-0" />
              <span className="text-muted-foreground">
                <Link href="/" className="text-primary font-semibold hover:underline">Sign in</Link>{' '}
                to fill in the participation form or ask the faculty coordinator a question.
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-lg">Announced Events &amp; Sports</h2>
            <Badge variant="outline" className="ml-1">{announcedEvents.length} open</Badge>
          </div>
          <div className="space-y-5">
            {announcedEvents.map((event) => {
              const myApp = currentUser
                ? applications.find(
                    (a) => a.eventId === event.id && a.studentEmail === currentUser.email
                  )
                : undefined;
              return (
                <AnnouncementCard
                  key={event.id}
                  event={event}
                  hasApplied={!!myApp}
                  myApp={myApp}
                  onApply={() => {
                    if (!currentUser) {
                      // Redirect unauthenticated users to sign-in
                      window.location.href = '/';
                      return;
                    }
                    setQuickApplyEventId(event.id);
                  }}
                  onViewDetail={() => setSelectedEventId(event.id)}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Apply Modal — participation form that appears after admin posts an event */}
      <QuickApplyModal
        event={quickApplyEvent ?? null}
        currentUser={currentUser}
        onApply={applyToEvent}
        onClose={() => setQuickApplyEventId(null)}
      />
    </div>
  );
}
