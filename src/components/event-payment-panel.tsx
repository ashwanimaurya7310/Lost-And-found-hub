'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import type { CampusEvent, PaymentMethod } from '@/lib/events-store';
import { buildUpiPaymentUri, generateQrMatrix } from '@/lib/qr-code';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  IndianRupee,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';

export const DEFAULT_PAYMENT_UPI_ID = 'ashwanimaurya7310@oksbi';
export const DEFAULT_PAYMENT_PAYEE_NAME = 'Ashwani Maurya';
export const DEFAULT_PAYMENT_QR_IMAGE = '/payment-qr.jpg';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  qr: 'QR Code Scan',
  gpay: 'Google Pay (GPay)',
  phonepe: 'PhonePe',
  paytm: 'Paytm',
  upi_id: 'UPI ID',
  card: 'Debit / Credit Card',
  netbanking: 'NetBanking',
};

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

export function QrCodeSvg({ value, size = 200 }: QrCodeSvgProps) {
  const matrix = useMemo(() => {
    try {
      return generateQrMatrix(value);
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border bg-muted text-xs text-muted-foreground"
        style={{ width: size, height: size }}
      >
        QR unavailable
      </div>
    );
  }

  const count = matrix.length;
  const quiet = 4;
  const total = count + quiet * 2;
  const rects: string[] = [];

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r][c]) {
        rects.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="UPI Payment QR Code"
      className="rounded-xl bg-white p-2 shadow-sm border"
    >
      <rect width={total} height={total} fill="#ffffff" />
      <path d={rects.join('')} fill="#0f172a" />
    </svg>
  );
}

interface EventPaymentStepProps {
  event: CampusEvent;
  studentName: string;
  studentId: string;
  submitting: boolean;
  onBack: () => void;
  onConfirmPayment: (payment: {
    paymentMethod: PaymentMethod;
    paymentAmount: number;
    paymentReference: string;
    paymentProofUrl?: string;
    paymentProofName?: string;
  }) => Promise<void>;
}

type PaymentTab = 'qr' | 'upi_apps' | 'other';

export function EventPaymentStep({
  event,
  studentName,
  studentId,
  submitting,
  onBack,
  onConfirmPayment,
}: EventPaymentStepProps) {
  const { toast } = useToast();
  const amount = event.entryFee ?? 0;
  const customUpiId = event.paymentUpiId?.trim() || '';
  const upiId = customUpiId || DEFAULT_PAYMENT_UPI_ID;
  const payeeName = event.paymentPayeeName?.trim() || DEFAULT_PAYMENT_PAYEE_NAME;
  const useCustomGeneratedQr =
    !event.paymentQrUrl && !!customUpiId && customUpiId !== DEFAULT_PAYMENT_UPI_ID;

  const [activeTab, setActiveTab] = useState<PaymentTab>('qr');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('qr');
  const [payerUpiId, setPayerUpiId] = useState('');
  const [otherChannel, setOtherChannel] = useState<'card' | 'netbanking'>('card');
  const [selectedBank, setSelectedBank] = useState('State Bank of India (SBI)');
  const [cardLast4, setCardLast4] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const upiUri = useMemo(
    () =>
      buildUpiPaymentUri({
        upiId,
        payeeName,
        amount,
        note: `${event.title} Fee`,
      }),
    [upiId, payeeName, amount, event.title]
  );

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      toast({ title: 'UPI ID copied', description: upiId });
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      toast({ title: 'Copy UPI ID', description: upiId });
    }
  };

  const handleLaunchUpiApp = (app: 'gpay' | 'phonepe' | 'paytm' | 'upi_id') => {
    setSelectedMethod(app);
    const query = upiUri.replace(/^upi:\/\/pay\?/, '');
    const appUri =
      app === 'gpay'
        ? `tez://upi/pay?${query}`
        : app === 'phonepe'
        ? `phonepe://pay?${query}`
        : app === 'paytm'
        ? `paytmmp://pay?${query}`
        : upiUri;

    // Trigger UPI app deep link where supported (mobile browsers / installed apps)
    try {
      const anchor = document.createElement('a');
      anchor.href = appUri;
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      // Fallback safely on desktop browsers
    }

    toast({
      title: `Selected ${PAYMENT_METHOD_LABELS[app]}`,
      description:
        'Complete the payment in your UPI app (or scan the QR code) and enter the Transaction / UTR ID below.',
    });
  };

  const handleGenerateDemoRef = (methodOverride?: PaymentMethod) => {
    const prefix =
      (methodOverride ?? selectedMethod) === 'gpay'
        ? 'GPAY'
        : (methodOverride ?? selectedMethod) === 'phonepe'
        ? 'PHPE'
        : (methodOverride ?? selectedMethod) === 'paytm'
        ? 'PYTM'
        : (methodOverride ?? selectedMethod) === 'card'
        ? 'CARD'
        : (methodOverride ?? selectedMethod) === 'netbanking'
        ? 'NBK'
        : 'UPI';
    const randomNum = Math.floor(100000000 + Math.random() * 900000000);
    setTransactionRef(`${prefix}${randomNum}`);
  };

  const handleSimulateOtherPay = () => {
    if (otherChannel === 'card' && cardLast4.trim().length > 0 && cardLast4.trim().length < 4) {
      toast({
        title: 'Check card digits',
        description: 'Enter the last 4 digits of your card or leave blank for demo.',
        variant: 'destructive',
      });
      return;
    }
    setSelectedMethod(otherChannel);
    handleGenerateDemoRef(otherChannel);
    toast({
      title: 'Payment Authorized',
      description: `₹${amount.toFixed(2)} authorized via ${PAYMENT_METHOD_LABELS[otherChannel]}. Click Complete Registration below.`,
    });
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Max screenshot size is 5 MB.',
        variant: 'destructive',
      });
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

  const handleSubmitPayment = async () => {
    if (!transactionRef.trim()) {
      toast({
        title: 'Transaction Reference Required',
        description:
          'Enter the UPI UTR / Transaction ID from your payment app (or click "Use Demo Ref" to test).',
        variant: 'destructive',
      });
      return;
    }

    let paymentProofUrl: string | undefined;
    let paymentProofName: string | undefined;

    if (proofFile) {
      const reader = new FileReader();
      paymentProofUrl = await new Promise<string>((resolve) => {
        reader.onload = (ev) => resolve(ev.target?.result as string);
        reader.readAsDataURL(proofFile);
      });
      paymentProofName = proofFile.name;
    }

    await onConfirmPayment({
      paymentMethod: selectedMethod,
      paymentAmount: amount,
      paymentReference: transactionRef.trim(),
      paymentProofUrl,
      paymentProofName,
    });
  };

  return (
    <div className="space-y-4">
      {/* Step Indicator */}
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Edit Application Form
        </button>
        <Badge variant="secondary" className="font-semibold">
          Step 2 of 2 · Fee Payment
        </Badge>
      </div>

      {/* Fee Summary Card */}
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 flex items-center justify-between gap-4">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            College Event Participation Fee
          </p>
          <p className="text-sm font-bold text-foreground truncate">{event.title}</p>
          <p className="text-xs text-muted-foreground truncate">
            {studentName}
            {studentId ? ` · ${studentId}` : ''}
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="inline-flex items-center text-2xl font-extrabold text-emerald-700">
            <IndianRupee className="w-5 h-5" />
            {amount}
          </div>
          <p className="text-[11px] text-muted-foreground">Payable to {payeeName}</p>
        </div>
      </div>

      {/* Payment Method Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/60 p-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab('qr');
            setSelectedMethod('qr');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 text-xs font-semibold transition-all ${
            activeTab === 'qr'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          Scan QR
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('upi_apps');
            if (!['gpay', 'phonepe', 'paytm', 'upi_id'].includes(selectedMethod)) {
              setSelectedMethod('gpay');
            }
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 text-xs font-semibold transition-all ${
            activeTab === 'upi_apps'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          GPay / PhonePe
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('other');
            setSelectedMethod(otherChannel);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 text-xs font-semibold transition-all ${
            activeTab === 'other'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          Card / Bank
        </button>
      </div>

      {/* Tab 1: QR Code */}
      {activeTab === 'qr' && (
        <div className="rounded-xl border bg-card p-4 flex flex-col items-center text-center space-y-3">
          {event.paymentQrUrl ? (
            <img
              src={event.paymentQrUrl}
              alt="Event Payment QR Code"
              className="w-56 h-56 object-contain rounded-xl border bg-white p-2 shadow-sm"
            />
          ) : useCustomGeneratedQr ? (
            <QrCodeSvg value={upiUri} size={184} />
          ) : (
            <img
              src={DEFAULT_PAYMENT_QR_IMAGE}
              alt={`UPI Payment QR Code - ${payeeName}`}
              className="w-60 max-h-72 object-contain rounded-xl border bg-white shadow-sm"
            />
          )}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-foreground">
              Scan with GPay, PhonePe, Paytm, or any UPI app to pay ₹{amount}
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 text-xs">
              <span className="font-mono text-foreground">{upiId}</span>
              <button
                type="button"
                onClick={() => void handleCopyUpi()}
                className="text-primary hover:text-primary/80 inline-flex items-center gap-1 font-semibold"
              >
                {copiedUpi ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUpi ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: UPI Apps (GPay / PhonePe / Paytm / UPI ID) */}
      {activeTab === 'upi_apps' && (
        <div className="rounded-xl border bg-card p-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleLaunchUpiApp('gpay')}
              className={`rounded-xl border-2 p-3 text-left transition-all flex items-center justify-between ${
                selectedMethod === 'gpay'
                  ? 'border-blue-600 bg-blue-500/10'
                  : 'border-border hover:border-blue-400'
              }`}
            >
              <div>
                <p className="text-sm font-bold text-foreground">Google Pay</p>
                <p className="text-[11px] text-muted-foreground">Pay ₹{amount} via GPay</p>
              </div>
              <ExternalLink className="w-4 h-4 text-blue-600 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleLaunchUpiApp('phonepe')}
              className={`rounded-xl border-2 p-3 text-left transition-all flex items-center justify-between ${
                selectedMethod === 'phonepe'
                  ? 'border-purple-600 bg-purple-500/10'
                  : 'border-border hover:border-purple-400'
              }`}
            >
              <div>
                <p className="text-sm font-bold text-foreground">PhonePe</p>
                <p className="text-[11px] text-muted-foreground">Pay ₹{amount} via PhonePe</p>
              </div>
              <ExternalLink className="w-4 h-4 text-purple-600 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleLaunchUpiApp('paytm')}
              className={`rounded-xl border-2 p-3 text-left transition-all flex items-center justify-between ${
                selectedMethod === 'paytm'
                  ? 'border-sky-600 bg-sky-500/10'
                  : 'border-border hover:border-sky-400'
              }`}
            >
              <div>
                <p className="text-sm font-bold text-foreground">Paytm</p>
                <p className="text-[11px] text-muted-foreground">Pay ₹{amount} via Paytm</p>
              </div>
              <ExternalLink className="w-4 h-4 text-sky-600 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleLaunchUpiApp('upi_id')}
              className={`rounded-xl border-2 p-3 text-left transition-all flex items-center justify-between ${
                selectedMethod === 'upi_id'
                  ? 'border-emerald-600 bg-emerald-500/10'
                  : 'border-border hover:border-emerald-400'
              }`}
            >
              <div>
                <p className="text-sm font-bold text-foreground">Any UPI App</p>
                <p className="text-[11px] text-muted-foreground">BHIM, Amazon Pay, etc.</p>
              </div>
              <ExternalLink className="w-4 h-4 text-emerald-600 shrink-0" />
            </button>
          </div>

          <div className="space-y-1.5 border-t pt-3">
            <label className="text-xs font-semibold text-foreground">
              Or pay via your UPI ID (VPA)
            </label>
            <div className="flex gap-2">
              <Input
                value={payerUpiId}
                onChange={(e) => setPayerUpiId(e.target.value)}
                placeholder="yourname@okaxis / @ybl"
                className="text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!payerUpiId.includes('@')) {
                    toast({
                      title: 'Enter a valid UPI ID',
                      description: 'Example: student@okicici or 9876543210@ybl',
                      variant: 'destructive',
                    });
                    return;
                  }
                  setSelectedMethod('upi_id');
                  handleGenerateDemoRef('upi_id');
                  toast({
                    title: 'UPI Request Initiated',
                    description: `Approve the ₹${amount} request in your UPI app for ${payerUpiId}.`,
                  });
                }}
              >
                Verify &amp; Pay
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Paying to college UPI: <span className="font-mono font-medium">{upiId}</span>
            </p>
          </div>
        </div>
      )}

      {/* Tab 3: Card / NetBanking */}
      {activeTab === 'other' && (
        <div className="rounded-xl border bg-card p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setOtherChannel('card');
                setSelectedMethod('card');
              }}
              className={`rounded-lg border p-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 ${
                otherChannel === 'card'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              Debit / Credit Card
            </button>
            <button
              type="button"
              onClick={() => {
                setOtherChannel('netbanking');
                setSelectedMethod('netbanking');
              }}
              className={`rounded-lg border p-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 ${
                otherChannel === 'netbanking'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              NetBanking
            </button>
          </div>

          {otherChannel === 'card' ? (
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground block">
                Cardholder / Last 4 Digits (for receipt)
              </label>
              <Input
                value={cardLast4}
                maxLength={4}
                onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                placeholder="Last 4 digits (optional, e.g. 4242)"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground block">Select Bank</label>
              <select
                value={selectedBank}
                onChange={(e) => setSelectedBank(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option>State Bank of India (SBI)</option>
                <option>HDFC Bank</option>
                <option>ICICI Bank</option>
                <option>Axis Bank</option>
                <option>Punjab National Bank</option>
                <option>Kotak Mahindra Bank</option>
              </select>
            </div>
          )}

          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={handleSimulateOtherPay}
          >
            <ShieldCheck className="w-4 h-4 mr-1.5 text-emerald-600" />
            Authorize ₹{amount} via {otherChannel === 'card' ? 'Card' : selectedBank}
          </Button>
        </div>
      )}

      {/* Transaction Reference & Optional Screenshot */}
      <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-foreground">
            Transaction / UTR Reference ID <span className="text-destructive">*</span>
          </label>
          <button
            type="button"
            onClick={() => handleGenerateDemoRef()}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            <Sparkles className="w-3 h-3" />
            Use Demo Ref
          </button>
        </div>
        <Input
          value={transactionRef}
          onChange={(e) => setTransactionRef(e.target.value)}
          placeholder="e.g. 412345678901 or UPI Ref ID after paying"
          className="bg-background font-mono text-sm"
        />

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground flex items-center gap-1">
            <Upload className="w-3.5 h-3.5" />
            Payment Screenshot
            <span className="text-muted-foreground font-normal">(optional, max 5 MB)</span>
          </label>
          <label className="flex items-center justify-center w-full h-16 border border-dashed border-border rounded-lg cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-all px-3">
            <input
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={handleProofFileChange}
            />
            {proofFile ? (
              <div className="flex items-center gap-2 text-xs">
                {proofPreview ? (
                  <img
                    src={proofPreview}
                    alt="Payment screenshot"
                    className="h-10 w-10 rounded object-cover"
                  />
                ) : (
                  <FileText className="w-5 h-5 text-primary" />
                )}
                <span className="font-medium truncate max-w-[240px]">{proofFile.name}</span>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">
                Click to upload GPay / PhonePe / bank payment receipt
              </span>
            )}
          </label>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onBack} disabled={submitting}>
          Back
        </Button>
        <Button
          type="button"
          onClick={() => void handleSubmitPayment()}
          disabled={submitting}
          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <CheckCircle2 className="w-4 h-4 mr-1.5" />
          {submitting
            ? 'Submitting Registration…'
            : `Confirm Payment (₹${amount}) & Submit`}
        </Button>
      </div>
    </div>
  );
}
