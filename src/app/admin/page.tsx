'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useItems, authStore, fetchServerData } from '@/lib/items-store';
import type { Item, Claim } from '@/lib/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Archive,
  Search,
  Check,
  X,
  Globe,
  EyeOff,
  Eye,
  Clock,
  Trash2,
  ShieldCheck,
  PlusCircle,
  LogOut,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Tag,
  AlertTriangle,
  FileText,
  RefreshCw,
  Trophy,
  Bell,
  ClipboardList,
  Pencil,
  CheckCircle2,
  XCircle,
  Users,
  IndianRupee,
  QrCode,
  Upload,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  useEventsStore,
  type CampusEvent,
  type EventCategory,
  type EventStatus,
  type EventApplication,
  type ApplicationStatus,
  type PaymentStatus,
} from '@/lib/events-store';
import {
  DEFAULT_PAYMENT_PAYEE_NAME,
  DEFAULT_PAYMENT_QR_IMAGE,
  DEFAULT_PAYMENT_UPI_ID,
  PAYMENT_METHOD_LABELS,
} from '@/components/event-payment-panel';
import { Input } from '@/components/ui/input';

export default function AdminDashboard() {
  const {
    items,
    claims,
    adminUser,
    isAdmin,
    isLoaded,
    setModerationStatus,
    updateItem,
    deleteItem,
    updateClaimStatus,
  } = useItems();

  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const { toast } = useToast();
  const router = useRouter();

  // ─── Events store ───
  const {
    events,
    applications,
    loadError: eventsLoadError,
    refresh: refreshEvents,
    addEvent,
    updateEvent,
    deleteEvent,
    updateApplicationStatus,
  } = useEventsStore();

  // ─── Event management state ───
  const [showEventForm, setShowEventForm] = useState(false);
  const [isPaidEvent, setIsPaidEvent] = useState(false);
  const [eventFormData, setEventFormData] = useState({
    title: '',
    description: '',
    category: 'sports' as EventCategory,
    status: 'upcoming' as EventStatus,
    eventDate: '',
    eventTime: '',
    venue: '',
    coordinatorName: '',
    coordinatorContact: '',
    passRequirements: '',
    additionalInfo: '',
    maxParticipants: 0,
    allowRemote: false,
    entryFee: 0,
    paymentUpiId: DEFAULT_PAYMENT_UPI_ID,
    paymentPayeeName: DEFAULT_PAYMENT_PAYEE_NAME,
    paymentQrUrl: '',
  });
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const [appFeedback, setAppFeedback] = useState<Record<string, string>>({});


  // Protect Admin Dashboard: If not authenticated as admin, redirect to admin login
  useEffect(() => {
    if (isLoaded && (!adminUser || adminUser.role !== 'admin')) {
      router.replace('/admin/login');
    }
  }, [isLoaded, adminUser, router]);

  const totalItems = items.length;
  const lostItems = items.filter((item) => item.status === 'lost').length;
  const foundItems = items.filter((item) => item.status === 'found').length;
  const pendingApprovals = items.filter(
    (item) => item.moderationStatus === 'pending' || item.isPublic === false
  );
  const pendingClaims = claims.filter((claim) => claim.status === 'pending').length;

  // Dynamic category breakdown data for the analytics chart
  const categoriesList = ['Electronics', 'Books', 'Clothing', 'Accessories', 'Other'];
  const chartData = categoriesList.map((catName) => {
    const lost = items.filter(
      (item) =>
        item.status === 'lost' &&
        (item.category?.name?.toLowerCase() === catName.toLowerCase() ||
          item.category?.id?.toLowerCase() === catName.toLowerCase())
    ).length;

    const found = items.filter(
      (item) =>
        item.status === 'found' &&
        (item.category?.name?.toLowerCase() === catName.toLowerCase() ||
          item.category?.id?.toLowerCase() === catName.toLowerCase())
    ).length;

    return { name: catName, lost, found };
  });

  const handleAdminLogout = () => {
    authStore.logoutAdmin();
    toast({
      title: 'Admin Signed Out',
      description: 'You have logged out of the Admin Portal.',
    });
    router.replace('/admin/login');
  };

  const handleMakePublic = (item: Item) => {
    setModerationStatus(item.id, 'approved', true);
    toast({
      title: 'Item Approved & Published!',
      description: `"${item.name}" is now live on the public catalog.`,
    });
  };

  const handleHideItem = (item: Item) => {
    updateItem(item.id, { isPublic: false });
    toast({
      title: 'Item Hidden',
      description: `"${item.name}" has been hidden from the public catalog.`,
    });
  };

  const handleRejectItem = (item: Item) => {
    setModerationStatus(item.id, 'rejected', false);
    toast({
      variant: 'destructive',
      title: 'Item Rejected',
      description: `"${item.name}" was rejected.`,
    });
  };

  const handleDeleteItem = (item: Item) => {
    if (confirm(`Are you sure you want to permanently delete "${item.name}"?`)) {
      deleteItem(item.id);
      if (selectedItem?.id === item.id) {
        setPreviewOpen(false);
      }
      toast({
        title: 'Item Permanently Deleted',
        description: `"${item.name}" was removed from the database.`,
      });
    }
  };

  const handleClaimAction = (claimId: string, status: 'approved' | 'rejected') => {
    updateClaimStatus(claimId, status);
    toast({
      title: `Claim ${status === 'approved' ? 'Approved' : 'Rejected'}`,
      description: `Claim status updated to ${status}.`,
    });
  };

  const openPreview = (item: Item) => {
    setSelectedItem(item);
    setPreviewOpen(true);
  };

  // ─── Event form helpers ───
  const resetEventForm = () => {
    setIsPaidEvent(false);
    setEventFormData({
      title: '', description: '', category: 'sports', status: 'upcoming',
      eventDate: '', eventTime: '', venue: '', coordinatorName: '',
      coordinatorContact: '', passRequirements: '', additionalInfo: '',
      maxParticipants: 0, allowRemote: false,
      entryFee: 0,
      paymentUpiId: DEFAULT_PAYMENT_UPI_ID,
      paymentPayeeName: DEFAULT_PAYMENT_PAYEE_NAME,
      paymentQrUrl: '',
    });
    setEditingEventId(null);
  };

  const handleEventFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventFormData.title.trim() || !eventFormData.eventDate || !eventFormData.venue.trim()) {
      toast({ title: 'Missing fields', description: 'Title, date and venue are required.', variant: 'destructive' });
      return;
    }
    const finalFee = isPaidEvent ? eventFormData.entryFee : 0;
    if (isPaidEvent && (!Number.isFinite(finalFee) || finalFee <= 0)) {
      toast({
        title: 'Enter a valid fee amount',
        description: 'Please enter a payment amount greater than ₹0, or switch to Free Event.',
        variant: 'destructive',
      });
      return;
    }
    const payload = { ...eventFormData, entryFee: finalFee };
    try {
      if (editingEventId) {
        await updateEvent(editingEventId, payload);
        toast({ title: '✅ Event Updated', description: `"${eventFormData.title}" has been updated and students will see the changes.` });
      } else {
        await addEvent({ ...payload, createdByAdminEmail: adminUser?.email || 'admin' });
        toast({ title: '🎉 Event Announced!', description: `"${eventFormData.title}" is now live and visible to all students.` });
      }
      resetEventForm();
      setShowEventForm(false);
    } catch (error) {
      toast({
        title: 'Event update failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleEditEvent = (ev: CampusEvent) => {
    const existingFee = typeof ev.entryFee === 'number' && ev.entryFee > 0 ? ev.entryFee : 0;
    setIsPaidEvent(existingFee > 0);
    setEventFormData({
      title: ev.title, description: ev.description, category: ev.category,
      status: ev.status, eventDate: ev.eventDate, eventTime: ev.eventTime,
      venue: ev.venue, coordinatorName: ev.coordinatorName,
      coordinatorContact: ev.coordinatorContact, passRequirements: ev.passRequirements,
      additionalInfo: ev.additionalInfo, maxParticipants: ev.maxParticipants,
      allowRemote: ev.allowRemote,
      entryFee: existingFee,
      paymentUpiId: ev.paymentUpiId || DEFAULT_PAYMENT_UPI_ID,
      paymentPayeeName: ev.paymentPayeeName || DEFAULT_PAYMENT_PAYEE_NAME,
      paymentQrUrl: ev.paymentQrUrl ?? '',
    });
    setEditingEventId(ev.id);
    setShowEventForm(true);
  };

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'QR file too large', description: 'Max image size is 5 MB.', variant: 'destructive' });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setEventFormData((prev) => ({ ...prev, paymentQrUrl: (ev.target?.result as string) || '' }));
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteEvent = async (ev: CampusEvent) => {
    if (!confirm(`Delete "${ev.title}"? This will also remove all applications and Q&A for this event.`)) return;
    try {
      await deleteEvent(ev.id);
      toast({ title: 'Event Deleted', description: `"${ev.title}" was removed.`, variant: 'destructive' });
    } catch (error) {
      toast({
        title: 'Delete failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleAppAction = async (
    appId: string,
    status: ApplicationStatus,
    paymentStatus?: PaymentStatus
  ) => {
    const feedback = appFeedback[appId] || undefined;
    try {
      await updateApplicationStatus(appId, status, feedback, paymentStatus);
      setAppFeedback((prev) => { const n = { ...prev }; delete n[appId]; return n; });
      toast({
        title:
          paymentStatus === 'verified' && status === 'pending'
            ? '✅ Payment Verified'
            : status === 'approved'
            ? '✅ Application Approved'
            : '❌ Application Rejected',
        description:
          paymentStatus === 'verified' && status === 'pending'
            ? 'Student payment receipt marked as verified.'
            : 'Feedback sent to the student.',
      });
    } catch (error) {
      toast({
        title: 'Application update failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  if (!isLoaded || !adminUser || adminUser.role !== 'admin') {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 text-muted-foreground text-sm">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-medium">Verifying admin access...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6 max-w-7xl mx-auto">
      {/* Top Header with Admin Session Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl bg-slate-900 text-white shadow-lg border border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Admin Moderation Dashboard</h2>
            <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-xs">
              Staff Portal
            </Badge>
          </div>
          <p className="text-slate-400 text-xs md:text-sm">
            Review user reports, inspect full reporter contact info, approve items for public listing, and verify claims.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await fetchServerData();
              toast({
                title: 'Data Synchronized',
                description: 'Latest reports and claims fetched from server.',
              });
            }}
            className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white text-xs"
            title="Fetch latest updates from all devices"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5 text-emerald-400 animate-spin-hover" />
            <span>Live Sync</span>
          </Button>

          <Button asChild variant="outline" size="sm" className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white">
            <Link href="/">
              <Globe className="mr-1.5 h-4 w-4" />
              Public Catalog
            </Link>
          </Button>

          <Button asChild size="sm" className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold shadow-sm">
            <Link href="/report">
              <PlusCircle className="mr-1.5 h-4 w-4" />
              Add Item
            </Link>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleAdminLogout}
            className="text-slate-400 hover:text-red-400 hover:bg-red-500/10 text-xs"
          >
            <LogOut className="h-4 w-4 mr-1" />
            Sign Out Admin
          </Button>
        </div>
      </div>

      {/* Admin Metrics Row (All initial counts reflect real data) */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        {/* Pending Approvals */}
        <Card className="border-amber-300 dark:border-amber-800/60 shadow-sm bg-amber-500/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-amber-700 dark:text-amber-400">
              Pending Approvals
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-amber-600 dark:text-amber-400">
              {pendingApprovals.length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting admin publication</p>
          </CardContent>
        </Card>

        {/* Total Items */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Items</CardTitle>
            <Archive className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold">{totalItems}</div>
            <p className="text-xs text-muted-foreground mt-1">In database</p>
          </CardContent>
        </Card>

        {/* Lost Items */}
        <Card className="border-destructive/20 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-destructive">Lost Items</CardTitle>
            <Search className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-destructive">{lostItems}</div>
            <p className="text-xs text-muted-foreground mt-1">Reported lost by users</p>
          </CardContent>
        </Card>

        {/* Found Items */}
        <Card className="border-emerald-500/20 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              Found Items
            </CardTitle>
            <Search className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {foundItems}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Found & reported</p>
          </CardContent>
        </Card>

        {/* Pending Claims */}
        <Card className="border-blue-500/20 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold text-blue-600 dark:text-blue-400">
              Pending Claims
            </CardTitle>
            <Check className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-blue-600 dark:text-blue-400">
              {pendingClaims}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Ownership verification needed</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs for Moderation */}
      <Tabs defaultValue="pending" className="space-y-4">
        <TabsList className="grid w-full grid-cols-5 max-w-2xl">
          <TabsTrigger value="pending" className="relative">
            Pending Review
            {pendingApprovals.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500 text-white font-bold">
                {pendingApprovals.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="all">All Items ({items.length})</TabsTrigger>
          <TabsTrigger value="claims">Claims ({claims.length})</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="events" className="relative">
            <Trophy className="w-3.5 h-3.5 mr-1" />
            Events
            {events.filter((e) => e.status === 'upcoming' || e.status === 'ongoing').length > 0 && (
              <span className="ml-1 px-1.5 rounded-full text-[10px] bg-indigo-500 text-white font-bold">
                {events.filter((e) => e.status === 'upcoming' || e.status === 'ongoing').length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>


        {/* TAB 1: PENDING APPROVALS */}
        <TabsContent value="pending" className="space-y-4">
          <Card className="border-amber-200/60 dark:border-amber-900/40">
            <CardHeader className="pb-3">
              <div>
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <Clock className="h-5 w-5 text-amber-500" />
                  Items Awaiting Admin Approval
                </CardTitle>
                <CardDescription>
                  Review submitted details, check reporter information, and make items public on the campus catalog.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {pendingApprovals.length === 0 ? (
                <div className="text-center py-14 border rounded-xl border-dashed bg-muted/20">
                  <ShieldCheck className="mx-auto h-12 w-12 text-emerald-500/60 mb-2" />
                  <h3 className="font-semibold text-base">All Caught Up!</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    No items currently pending moderation. When users submit new reports, they will appear here.
                  </p>
                </div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="w-[70px]">Photo</TableHead>
                        <TableHead>Item Name & Details</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Reporter Info</TableHead>
                        <TableHead>Location & Date</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingApprovals.map((item) => (
                        <TableRow key={item.id} className="hover:bg-muted/40">
                          <TableCell>
                            <div
                              onClick={() => openPreview(item)}
                              className="relative h-14 w-14 rounded-md overflow-hidden bg-muted cursor-pointer border hover:opacity-80 transition-opacity flex items-center justify-center"
                            >
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="text-[10px] text-muted-foreground">No Img</div>
                              )}
                            </div>
                          </TableCell>

                          <TableCell>
                            <div
                              className="font-semibold text-foreground hover:underline cursor-pointer flex items-center gap-1.5"
                              onClick={() => openPreview(item)}
                            >
                              {item.name}
                            </div>
                            <div className="text-xs text-muted-foreground line-clamp-1 max-w-xs mt-0.5">
                              {item.description}
                            </div>
                          </TableCell>

                          <TableCell>
                            <Badge
                              variant={item.status === 'lost' ? 'destructive' : 'secondary'}
                              className="capitalize font-semibold text-xs"
                            >
                              {item.status === 'lost' ? '🔍 Lost' : '🎁 Found'}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-xs">{item.category?.name || 'General'}</TableCell>

                          <TableCell>
                            <div className="text-xs font-medium text-foreground">
                              {item.reporterName || 'Anonymous'}
                            </div>
                            {item.reporterContact && (
                              <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                                <Mail className="w-3 h-3 text-primary" />
                                <span>{item.reporterContact}</span>
                              </div>
                            )}
                          </TableCell>

                          <TableCell>
                            <div className="text-xs font-medium flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-muted-foreground" />
                              {item.location}
                            </div>
                            <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3" />
                              {item.date}
                            </div>
                          </TableCell>

                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 px-2.5"
                                onClick={() => handleMakePublic(item)}
                              >
                                <Globe className="mr-1 h-3.5 w-3.5" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs h-8 px-2.5"
                                onClick={() => openPreview(item)}
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                Inspect
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-xs text-destructive hover:bg-destructive/10 h-8 w-8 p-0"
                                onClick={() => handleRejectItem(item)}
                                title="Reject"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: ALL ITEMS */}
        <TabsContent value="all" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold">All Registered Items</CardTitle>
              <CardDescription>
                Full directory of all lost and found items. You can toggle public visibility, inspect details, or remove entries.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {items.length === 0 ? (
                <div className="text-center py-14 border rounded-xl border-dashed bg-muted/20">
                  <Archive className="mx-auto h-12 w-12 text-muted-foreground/60 mb-2" />
                  <h3 className="font-semibold text-base">No Items in Database</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    The database is currently clean (0 items). When users report items, they will be listed here.
                  </p>
                </div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="w-[60px]">Photo</TableHead>
                        <TableHead>Item Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Visibility</TableHead>
                        <TableHead>Reporter</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead className="text-right">Controls</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item) => {
                        const isPublic = item.isPublic !== false && item.moderationStatus === 'approved';
                        return (
                          <TableRow key={item.id} className="hover:bg-muted/40">
                            <TableCell>
                              <div
                                onClick={() => openPreview(item)}
                                className="relative h-12 w-12 rounded-md overflow-hidden bg-muted cursor-pointer border flex items-center justify-center"
                              >
                                {item.imageUrl ? (
                                  <img
                                    src={item.imageUrl}
                                    alt={item.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span className="text-[10px] text-muted-foreground">N/A</span>
                                )}
                              </div>
                            </TableCell>

                            <TableCell>
                              <div className="font-semibold text-sm">{item.name}</div>
                              <div className="text-xs text-muted-foreground">{item.date}</div>
                            </TableCell>

                            <TableCell>
                              <Badge
                                variant={item.status === 'lost' ? 'destructive' : 'secondary'}
                                className="capitalize text-xs font-medium"
                              >
                                {item.status}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-xs">{item.category?.name || 'General'}</TableCell>

                            <TableCell>
                              {isPublic ? (
                                <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-300 text-[11px] gap-1">
                                  <Globe className="w-3 h-3" /> Public
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 text-[11px] gap-1">
                                  <EyeOff className="w-3 h-3" /> Hidden / Pending
                                </Badge>
                              )}
                            </TableCell>

                            <TableCell>
                              <div className="text-xs">{item.reporterName || 'Anonymous'}</div>
                              {item.reporterContact && (
                                <div className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                                  {item.reporterContact}
                                </div>
                              )}
                            </TableCell>

                            <TableCell className="text-xs">{item.location}</TableCell>

                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                {isPublic ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-xs h-7 px-2"
                                    onClick={() => handleHideItem(item)}
                                  >
                                    <EyeOff className="h-3 w-3 mr-1" />
                                    Hide
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-7 px-2"
                                    onClick={() => handleMakePublic(item)}
                                  >
                                    <Globe className="h-3 w-3 mr-1" />
                                    Make Public
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0"
                                  onClick={() => openPreview(item)}
                                  title="View Full Details"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive h-7 w-7 p-0 hover:bg-destructive/10"
                                  onClick={() => handleDeleteItem(item)}
                                  title="Delete"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: CLAIMS */}
        <TabsContent value="claims" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold">User Ownership Claims</CardTitle>
              <CardDescription>
                Review submitted proof of ownership for found items. Approve legitimate claims to notify students.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {claims.length === 0 ? (
                <div className="text-center py-14 border rounded-xl border-dashed bg-muted/20">
                  <Check className="mx-auto h-12 w-12 text-muted-foreground/60 mb-2" />
                  <h3 className="font-semibold text-base">No Claims Submitted</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    When users claim found items from the catalog, their proof and contact details will appear here.
                  </p>
                </div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Target Item</TableHead>
                        <TableHead>Claimant ID / Email</TableHead>
                        <TableHead>Claim Message / Proof Details</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {claims.map((claim) => {
                        const targetItem = items.find((i) => String(i.id) === String(claim.itemId));
                        return (
                          <TableRow key={claim.id}>
                            <TableCell>
                              <div className="font-semibold text-sm">
                                {targetItem?.name || `Item #${claim.itemId}`}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {targetItem?.location || 'Unknown location'}
                              </div>
                            </TableCell>

                            <TableCell className="text-xs font-medium">
                              {claim.userId}
                            </TableCell>

                            <TableCell className="text-xs max-w-sm">
                              <div className="p-2 rounded bg-muted/40 border text-foreground">
                                {claim.message || 'No description provided.'}
                              </div>
                            </TableCell>

                            <TableCell className="text-xs text-muted-foreground">{claim.date}</TableCell>

                            <TableCell>
                              <Badge
                                variant={
                                  claim.status === 'pending'
                                    ? 'outline'
                                    : claim.status === 'approved'
                                    ? 'default'
                                    : 'destructive'
                                }
                                className="capitalize text-xs font-semibold"
                              >
                                {claim.status}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-right">
                              {claim.status === 'pending' ? (
                                <div className="flex justify-end gap-1.5">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-xs text-emerald-600 hover:bg-emerald-50 border-emerald-200"
                                    onClick={() => handleClaimAction(claim.id, 'approved')}
                                  >
                                    <Check className="h-3.5 w-3.5 mr-1" />
                                    Approve
                                  </Button>
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    className="h-7 text-xs"
                                    onClick={() => handleClaimAction(claim.id, 'rejected')}
                                  >
                                    <X className="h-3.5 w-3.5 mr-1" />
                                    Reject
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground font-medium">Resolved</span>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: ANALYTICS & CHARTS */}
        <TabsContent value="analytics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Items Overview by Category</CardTitle>
              <CardDescription>Live breakdown of lost vs. found items by category.</CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="lost" fill="hsl(var(--destructive))" name="Lost Items" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="found" fill="hsl(var(--primary))" name="Found Items" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events" className="space-y-4">
          {eventsLoadError && (
            <Card className="border-destructive/40">
              <CardContent className="flex items-center justify-between gap-4 py-4">
                <p className="text-sm text-destructive">{eventsLoadError}</p>
                <Button variant="outline" size="sm" onClick={() => void refreshEvents().catch((error) => console.error('Failed to reload events:', error))}>
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-primary" />
                  Campus event updates
                </CardTitle>
                <CardDescription className="mt-1">
                  Post an event or sports update to make it visible to students. Participation forms are available only for posted updates.
                </CardDescription>
              </div>
              {!showEventForm && (
                <Button
                  onClick={() => {
                    resetEventForm();
                    setShowEventForm(true);
                  }}
                  className="shrink-0"
                >
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Post an update
                </Button>
              )}
            </CardHeader>
            {showEventForm && (
              <CardContent>
                <form onSubmit={handleEventFormSubmit} className="space-y-5 border-t pt-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-1.5 text-sm font-medium">
                      Update title *
                      <Input
                        required
                        value={eventFormData.title}
                        onChange={(e) => setEventFormData({ ...eventFormData, title: e.target.value })}
                        placeholder="e.g. Inter-college football tournament"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      Category
                      <select
                        value={eventFormData.category}
                        onChange={(e) => setEventFormData({ ...eventFormData, category: e.target.value as EventCategory })}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="sports">Sports / Game</option>
                        <option value="cultural">Cultural</option>
                        <option value="academic">Academic</option>
                        <option value="workshop">Workshop</option>
                        <option value="fest">Fest</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      Date *
                      <Input
                        required
                        type="date"
                        value={eventFormData.eventDate}
                        onChange={(e) => setEventFormData({ ...eventFormData, eventDate: e.target.value })}
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      Time
                      <Input
                        value={eventFormData.eventTime}
                        onChange={(e) => setEventFormData({ ...eventFormData, eventTime: e.target.value })}
                        placeholder="e.g. 10:00 AM – 4:00 PM"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      Venue *
                      <Input
                        required
                        value={eventFormData.venue}
                        onChange={(e) => setEventFormData({ ...eventFormData, venue: e.target.value })}
                        placeholder="Location or online meeting details"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      Announcement status
                      <select
                        value={eventFormData.status}
                        onChange={(e) => setEventFormData({ ...eventFormData, status: e.target.value as EventStatus })}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="upcoming">Upcoming - open for participation</option>
                        <option value="ongoing">Ongoing - open for participation</option>
                        <option value="completed">Completed - closed</option>
                        <option value="cancelled">Cancelled - closed</option>
                      </select>
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      Faculty coordinator
                      <Input
                        value={eventFormData.coordinatorName}
                        onChange={(e) => setEventFormData({ ...eventFormData, coordinatorName: e.target.value })}
                        placeholder="Coordinator name"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      Coordinator contact
                      <Input
                        value={eventFormData.coordinatorContact}
                        onChange={(e) => setEventFormData({ ...eventFormData, coordinatorContact: e.target.value })}
                        placeholder="Email or phone"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1.5 text-sm font-medium">
                    Details
                    <textarea
                      value={eventFormData.description}
                      onChange={(e) => setEventFormData({ ...eventFormData, description: e.target.value })}
                      className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      placeholder="Tell students about the game or event and how they can take part."
                    />
                  </label>

                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-1.5 text-sm font-medium">
                      Participation requirements
                      <textarea
                        value={eventFormData.passRequirements}
                        onChange={(e) => setEventFormData({ ...eventFormData, passRequirements: e.target.value })}
                        className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        placeholder="What should students bring or submit?"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      Additional information
                      <textarea
                        value={eventFormData.additionalInfo}
                        onChange={(e) => setEventFormData({ ...eventFormData, additionalInfo: e.target.value })}
                        className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        placeholder="Eligibility, rules, prizes, or other details"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-6">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={eventFormData.allowRemote}
                        onChange={(e) => setEventFormData({ ...eventFormData, allowRemote: e.target.checked })}
                        className="h-4 w-4 accent-primary"
                      />
                      Allow remote participation
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      Participant limit
                      <Input
                        type="number"
                        min="0"
                        value={eventFormData.maxParticipants}
                        onChange={(e) => setEventFormData({ ...eventFormData, maxParticipants: Number(e.target.value) || 0 })}
                        className="w-24"
                      />
                      <span className="text-xs text-muted-foreground">0 = no limit</span>
                    </label>
                  </div>

                  {/* Prominent Payment / Entry Fee Option */}
                  <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold flex items-center gap-1.5">
                          <IndianRupee className="h-4 w-4 text-emerald-600" />
                          Event / Sport Registration Fee
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Choose whether this event is free or requires students to pay a fee after filling out the form.
                        </p>
                      </div>
                      <div className="inline-flex rounded-lg border bg-background p-1 gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsPaidEvent(false);
                            setEventFormData({ ...eventFormData, entryFee: 0 });
                          }}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                            !isPaidEvent
                              ? 'bg-primary text-primary-foreground shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Free Event
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsPaidEvent(true)}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                            isPaidEvent
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Paid Event (Set Fee)
                        </button>
                      </div>
                    </div>

                    {isPaidEvent && (
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          <label className="space-y-1.5 text-sm font-medium">
                            Payment Amount (₹) *
                            <div className="relative">
                              <IndianRupee className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                              <Input
                                type="number"
                                min="1"
                                step="1"
                                required={isPaidEvent}
                                value={eventFormData.entryFee > 0 ? eventFormData.entryFee : ''}
                                onChange={(e) =>
                                  setEventFormData({
                                    ...eventFormData,
                                    entryFee: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                placeholder="Enter fee amount (e.g. 100)"
                                className="pl-9 bg-background"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {[50, 100, 200, 500].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setEventFormData({ ...eventFormData, entryFee: preset })}
                                  className={`px-2.5 py-0.5 rounded-full border text-xs font-medium transition-colors ${
                                    eventFormData.entryFee === preset
                                      ? 'border-emerald-600 bg-emerald-600 text-white'
                                      : 'bg-background text-muted-foreground hover:border-emerald-500'
                                  }`}
                                >
                                  ₹{preset}
                                </button>
                              ))}
                            </div>
                          </label>

                          <label className="space-y-1.5 text-sm font-medium">
                            Payee Display Name
                            <Input
                              value={eventFormData.paymentPayeeName}
                              onChange={(e) => setEventFormData({ ...eventFormData, paymentPayeeName: e.target.value })}
                              placeholder="e.g. Ashwani Maurya"
                              className="bg-background"
                            />
                          </label>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2 items-start">
                          <label className="space-y-1.5 text-sm font-medium">
                            College / Coordinator UPI ID
                            <Input
                              value={eventFormData.paymentUpiId}
                              onChange={(e) => setEventFormData({ ...eventFormData, paymentUpiId: e.target.value })}
                              placeholder="e.g. ashwanimaurya7310@oksbi"
                              className="bg-background font-mono text-xs"
                            />
                          </label>

                          <div className="space-y-1.5">
                            <span className="text-sm font-medium block">
                              Payment QR Code <span className="text-xs font-normal text-muted-foreground">(defaults to saved GPay QR)</span>
                            </span>
                            <div className="flex flex-wrap items-center gap-3">
                              <img
                                src={eventFormData.paymentQrUrl || DEFAULT_PAYMENT_QR_IMAGE}
                                alt="Active Payment QR"
                                className="h-16 w-16 rounded-lg border bg-white object-contain p-1 shadow-sm"
                              />
                              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-background px-3 py-2 text-xs font-medium hover:border-primary">
                                <Upload className="h-3.5 w-3.5" />
                                {eventFormData.paymentQrUrl ? 'Replace QR' : 'Upload Custom QR'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={handleQrFileChange}
                                />
                              </label>
                              {eventFormData.paymentQrUrl && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEventFormData({ ...eventFormData, paymentQrUrl: '' })}
                                >
                                  Reset QR
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 border-t pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        resetEventForm();
                        setShowEventForm(false);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit">
                      <Bell className="mr-2 h-4 w-4" />
                      {editingEventId ? 'Save update' : 'Post update'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            )}
          </Card>

          {events.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Bell className="mx-auto mb-3 h-10 w-10 text-muted-foreground/60" />
                <h3 className="font-semibold">No event updates posted</h3>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                  Students will not see participation options until you post an event or game update.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {events.map((event) => {
                const eventApplications = applications.filter((app) => app.eventId === event.id);
                const isExpanded = expandedEventId === event.id;
                return (
                  <Card key={event.id}>
                    <CardHeader className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-2">
                          <CardTitle>{event.title}</CardTitle>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant="outline" className="capitalize">{event.category}</Badge>
                            <Badge variant={event.status === 'cancelled' ? 'destructive' : 'secondary'} className="capitalize">
                              {event.status}
                            </Badge>
                            <Badge variant="outline">
                              <Users className="mr-1 h-3 w-3" />
                              {eventApplications.length} application{eventApplications.length === 1 ? '' : 's'}
                            </Badge>
                            {typeof event.entryFee === 'number' && event.entryFee > 0 && (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
                              >
                                <IndianRupee className="mr-0.5 h-3 w-3" />
                                {`₹${event.entryFee} Fee`}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" onClick={() => handleEditEvent(event)}>
                            <Pencil className="mr-1.5 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setExpandedEventId(isExpanded ? null : event.id)}
                          >
                            <ClipboardList className="mr-1.5 h-3.5 w-3.5" />
                            {isExpanded ? 'Hide applications' : 'View applications'}
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => void handleDeleteEvent(event)}>
                            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                            Delete
                          </Button>
                        </div>
                      </div>
                      <CardDescription>
                        {event.eventDate}{event.eventTime ? ` · ${event.eventTime}` : ''} · {event.venue}
                      </CardDescription>
                      {event.description && <p className="text-sm text-muted-foreground">{event.description}</p>}
                    </CardHeader>
                    {isExpanded && (
                      <CardContent className="border-t pt-4">
                        {eventApplications.length === 0 ? (
                          <p className="py-5 text-center text-sm text-muted-foreground">
                            No students have applied to participate yet.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {eventApplications.map((application) => (
                              <div key={application.id} className="rounded-lg border p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <p className="font-semibold">{application.studentName}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {application.studentEmail} · {application.studentId || 'No student ID'}
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      {application.participationType === 'remote' ? 'Remote participation' : 'In-person participation'}
                                      {application.phone ? ` · ${application.phone}` : ''}
                                    </p>
                                  </div>
                                  <Badge
                                    variant={
                                      application.status === 'approved'
                                        ? 'default'
                                        : application.status === 'rejected'
                                        ? 'destructive'
                                        : 'outline'
                                    }
                                    className="capitalize"
                                  >
                                    {application.status}
                                  </Badge>
                                </div>
                                <p className="mt-3 whitespace-pre-wrap text-sm">{application.statement}</p>
                                {application.paymentAmount && application.paymentAmount > 0 && (
                                  <div className="mt-3 rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs space-y-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-semibold text-emerald-800 flex items-center gap-1.5">
                                        <QrCode className="h-3.5 w-3.5" />
                                        Fee Paid: ₹{application.paymentAmount} via{' '}
                                        {application.paymentMethod
                                          ? PAYMENT_METHOD_LABELS[application.paymentMethod]
                                          : 'UPI'}
                                      </span>
                                      <Badge
                                        variant={
                                          application.paymentStatus === 'verified'
                                            ? 'default'
                                            : application.paymentStatus === 'rejected'
                                            ? 'destructive'
                                            : 'outline'
                                        }
                                        className="text-[11px]"
                                      >
                                        {application.paymentStatus === 'verified'
                                          ? 'Payment Verified'
                                          : application.paymentStatus === 'rejected'
                                          ? 'Payment Rejected'
                                          : 'Verification Pending'}
                                      </Badge>
                                    </div>
                                    <p className="text-muted-foreground font-mono">
                                      Ref / UTR: {application.paymentReference || 'N/A'}
                                      {application.paidAt
                                        ? ` · ${new Date(application.paidAt).toLocaleString('en-IN')}`
                                        : ''}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-3 pt-1">
                                      {application.paymentProofName && application.paymentProofUrl && (
                                        <a
                                          href={application.paymentProofUrl}
                                          download={application.paymentProofName}
                                          className="inline-flex items-center gap-1 text-primary underline"
                                        >
                                          <FileText className="h-3.5 w-3.5" />
                                          Receipt: {application.paymentProofName}
                                        </a>
                                      )}
                                      {application.paymentStatus === 'pending_verification' && (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-7 text-xs"
                                          onClick={() =>
                                            void handleAppAction(
                                              application.id,
                                              application.status,
                                              'verified'
                                            )
                                          }
                                        >
                                          <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                                          Verify Payment
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                )}
                                {application.performanceProofName && (
                                  <a
                                    href={application.performanceProofUrl}
                                    download={application.performanceProofName}
                                    className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline"
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    {application.performanceProofName}
                                  </a>
                                )}
                                {application.adminFeedback && (
                                  <p className="mt-2 text-xs text-muted-foreground">
                                    Previous feedback: {application.adminFeedback}
                                  </p>
                                )}
                                {application.status === 'pending' && (
                                  <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <Input
                                      value={appFeedback[application.id] || ''}
                                      onChange={(e) => setAppFeedback({ ...appFeedback, [application.id]: e.target.value })}
                                      placeholder="Optional feedback for the student"
                                      className="min-w-52 flex-1"
                                    />
                                    <Button size="sm" onClick={() => void handleAppAction(application.id, 'approved')}>
                                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => void handleAppAction(application.id, 'rejected')}
                                    >
                                      <XCircle className="mr-1.5 h-4 w-4" />
                                      Reject
                                    </Button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Comprehensive Item Inspection Modal (Displays ALL details user entered) */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          {selectedItem && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant={selectedItem.status === 'lost' ? 'destructive' : 'secondary'} className="capitalize font-bold">
                    {selectedItem.status === 'lost' ? '🔍 Lost Item' : '🎁 Found Item'}
                  </Badge>
                  {selectedItem.isPublic !== false && selectedItem.moderationStatus === 'approved' ? (
                    <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-300 text-xs">
                      Publicly Visible
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-amber-600 bg-amber-50 text-xs">
                      Pending Admin Review
                    </Badge>
                  )}
                </div>
                <DialogTitle className="text-2xl font-extrabold">{selectedItem.name}</DialogTitle>
                <DialogDescription>
                  Database Record #{selectedItem.id}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
                {/* Full Resolution Photo */}
                {selectedItem.imageUrl && (
                  <div className="relative h-64 w-full rounded-xl overflow-hidden bg-muted border flex items-center justify-center">
                    <img
                      src={selectedItem.imageUrl}
                      alt={selectedItem.name}
                      className="h-full w-full object-contain bg-black/5"
                    />
                  </div>
                )}

                {/* Complete Item Description */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-primary" /> Full Description Submitted by User
                  </h4>
                  <p className="text-sm bg-muted/40 p-3.5 rounded-lg border text-foreground leading-relaxed">
                    {selectedItem.description}
                  </p>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-card border space-y-1">
                    <span className="text-muted-foreground block flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-primary" /> Category
                    </span>
                    <span className="font-semibold text-sm">{selectedItem.category?.name || 'General'}</span>
                  </div>

                  <div className="p-3 rounded-lg bg-card border space-y-1">
                    <span className="text-muted-foreground block flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-primary" /> Location Reported
                    </span>
                    <span className="font-semibold text-sm">{selectedItem.location}</span>
                  </div>

                  <div className="p-3 rounded-lg bg-card border space-y-1">
                    <span className="text-muted-foreground block flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-primary" /> Date Reported
                    </span>
                    <span className="font-semibold text-sm">{selectedItem.date}</span>
                  </div>

                  <div className="p-3 rounded-lg bg-card border space-y-1">
                    <span className="text-muted-foreground block flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-primary" /> Moderation Status
                    </span>
                    <span className="font-semibold text-sm capitalize">{selectedItem.moderationStatus || 'pending'}</span>
                  </div>
                </div>

                {/* Reporter Contact Information (Highlighted for Admin) */}
                <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> User Reporter Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-muted-foreground block">Reporter Name:</span>
                      <span className="font-semibold text-sm text-foreground">
                        {selectedItem.reporterName || 'Anonymous Student'}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Contact Info / Email:</span>
                      <span className="font-semibold text-sm text-foreground">
                        {selectedItem.reporterContact || selectedItem.userId || 'Not provided'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <DialogFooter className="flex-col sm:flex-row gap-2 pt-2 border-t">
                <Button
                  variant="outline"
                  onClick={() => setPreviewOpen(false)}
                >
                  Close
                </Button>
                {selectedItem.isPublic !== false && selectedItem.moderationStatus === 'approved' ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      handleHideItem(selectedItem);
                      setPreviewOpen(false);
                    }}
                  >
                    <EyeOff className="mr-1.5 h-4 w-4" />
                    Hide from Catalog
                  </Button>
                ) : (
                  <Button
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    onClick={() => {
                      handleMakePublic(selectedItem);
                      setPreviewOpen(false);
                    }}
                  >
                    <Globe className="mr-1.5 h-4 w-4" />
                    Approve & Make Public
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="icon"
                  onClick={() => handleDeleteItem(selectedItem)}
                  title="Delete Item"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
