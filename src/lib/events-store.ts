'use client';

import { useCallback, useEffect, useState } from 'react';

export type EventCategory =
  | 'sports'
  | 'cultural'
  | 'academic'
  | 'workshop'
  | 'fest'
  | 'other';

export type EventStatus = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export interface CampusEvent {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  status: EventStatus;
  eventDate: string;
  eventTime: string;
  venue: string;
  coordinatorName: string;
  coordinatorContact: string;
  passRequirements: string;
  additionalInfo: string;
  imageUrl?: string;
  maxParticipants: number;
  allowRemote: boolean;
  entryFee?: number;
  paymentUpiId?: string;
  paymentPayeeName?: string;
  paymentQrUrl?: string;
  createdAt: number;
  createdByAdminEmail: string;
}

export type ApplicationStatus = 'pending' | 'approved' | 'rejected';

export type PaymentStatus =
  | 'not_required'
  | 'pending_verification'
  | 'verified'
  | 'rejected';

export type PaymentMethod =
  | 'qr'
  | 'gpay'
  | 'phonepe'
  | 'paytm'
  | 'upi_id'
  | 'card'
  | 'netbanking';

export interface EventApplication {
  id: string;
  eventId: string;
  studentEmail: string;
  studentName: string;
  studentId: string;
  phone: string;
  participationType: 'physical' | 'remote';
  statement: string;
  performanceProofUrl?: string;
  performanceProofName?: string;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentAmount?: number;
  paymentReference?: string;
  paymentProofUrl?: string;
  paymentProofName?: string;
  paidAt?: string;
  status: ApplicationStatus;
  appliedAt: string;
  adminFeedback?: string;
}

export interface QAMessage {
  id: string;
  eventId: string;
  authorRole: 'student' | 'admin';
  authorName: string;
  authorEmail: string;
  message: string;
  createdAt: string;
  parentId?: string;
}

const QA_STORAGE_KEY = 'campus_hub_event_qa_v2';
const QA_SYNC_EVENT = 'campus-events-qa-updated';

function getStoredQA(): QAMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QA_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as QAMessage[] : [];
  } catch (error) {
    console.error('Failed to read event Q&A from localStorage:', error);
    return [];
  }
}

function saveStoredQA(messages: QAMessage[]): void {
  try {
    localStorage.setItem(QA_STORAGE_KEY, JSON.stringify(messages));
    window.dispatchEvent(new CustomEvent(QA_SYNC_EVENT));
  } catch (error) {
    console.error('Failed to save event Q&A to localStorage:', error);
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.error || 'The event request could not be completed.');
  }
  return result as T;
}

export function useEventsStore() {
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [applications, setApplications] = useState<EventApplication[]>([]);
  const [qaMessages, setQAMessages] = useState<QAMessage[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await requestJson<{
        events: CampusEvent[];
        applications: EventApplication[];
      }>('/api/events', { cache: 'no-store' });
      setEvents(data.events);
      setApplications(data.applications);
      setQAMessages(getStoredQA());
      setLoadError(null);
      setIsLoaded(true);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to load event updates.');
      setIsLoaded(true);
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        await refresh();
      } catch (error) {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Failed to load event updates.');
          setIsLoaded(true);
        }
      }
    };

    void load();
    const intervalId = window.setInterval(() => void load(), 30_000);
    window.addEventListener('focus', load);
    const qaHandler = () => setQAMessages(getStoredQA());
    window.addEventListener(QA_SYNC_EVENT, qaHandler);
    window.addEventListener('storage', qaHandler);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', load);
      window.removeEventListener(QA_SYNC_EVENT, qaHandler);
      window.removeEventListener('storage', qaHandler);
    };
  }, [refresh]);

  const addEvent = useCallback(
    async (event: Omit<CampusEvent, 'id' | 'createdAt'>) => {
      const result = await requestJson<{ event: CampusEvent }>('/api/events', {
        method: 'POST',
        body: JSON.stringify(event),
      });
      setEvents((current) => [result.event, ...current]);
      setLoadError(null);
      return result.event;
    },
    [refresh]
  );

  const updateEvent = useCallback(
    async (id: string, updates: Partial<CampusEvent>) => {
      const result = await requestJson<{ event: CampusEvent }>(`/api/events/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      setEvents((current) =>
        current.map((event) => event.id === id ? result.event : event)
      );
      setLoadError(null);
      return result.event;
    },
    [refresh]
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      await requestJson<{ success: boolean }>(`/api/events/${id}`, {
        method: 'DELETE',
      });
      setEvents((current) => current.filter((event) => event.id !== id));
      setApplications((current) => current.filter((application) => application.eventId !== id));
      setLoadError(null);
      return true;
    },
    [refresh]
  );

  const applyToEvent = useCallback(
    async (application: Omit<EventApplication, 'id' | 'appliedAt' | 'status'>) => {
      const result = await requestJson<{ application: EventApplication }>(
        '/api/events/applications',
        {
          method: 'POST',
          body: JSON.stringify(application),
        }
      );
      setApplications((current) => [result.application, ...current]);
      setLoadError(null);
      return result.application;
    },
    [refresh]
  );

  const updateApplicationStatus = useCallback(
    async (
      id: string,
      status: ApplicationStatus,
      adminFeedback?: string,
      paymentStatus?: PaymentStatus
    ) => {
      const result = await requestJson<{ application: EventApplication }>(
        `/api/events/applications/${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, adminFeedback, paymentStatus }),
        }
      );
      setApplications((current) =>
        current.map((application) =>
          application.id === id ? result.application : application
        )
      );
      setLoadError(null);
      return result.application;
    },
    [refresh]
  );

  const postQAMessage = useCallback(
    (message: Omit<QAMessage, 'id' | 'createdAt'>) => {
      const created: QAMessage = {
        ...message,
        id: `qa_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      saveStoredQA([...getStoredQA(), created]);
      setQAMessages(getStoredQA());
      return created;
    },
    []
  );

  const deleteQAMessage = useCallback((id: string) => {
    const filtered = getStoredQA().filter((message) => message.id !== id);
    saveStoredQA(filtered);
    setQAMessages(filtered);
    return true;
  }, []);

  return {
    events,
    applications,
    qaMessages,
    isLoaded,
    loadError,
    refresh,
    addEvent,
    updateEvent,
    deleteEvent,
    applyToEvent,
    updateApplicationStatus,
    postQAMessage,
    deleteQAMessage,
  };
}
