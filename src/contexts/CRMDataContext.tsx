import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Lead,
  FollowUp,
  Meeting,
  Activity,
  PricingEntry,
  AuditLog,
  Notification,
  PipelineStage,
  User,
} from '../types';
import {
  INITIAL_LEADS,
  INITIAL_FOLLOW_UPS,
  INITIAL_MEETINGS,
  INITIAL_ACTIVITIES,
  INITIAL_PRICING_HISTORY,
  INITIAL_AUDIT_LOGS,
  INITIAL_NOTIFICATIONS,
} from '../data/mockData';
import { useAuth } from './AuthContext';
import { EmailNotificationService } from '../services/emailNotificationService';
import { DiscordNotificationService } from '../services/discordNotificationService';
import { isSupabaseEnabled } from '../lib/supabase';
import { SPECS, useSupabaseSync } from '../lib/supabaseSync';

interface CRMDataContextType {
  // Leads
  leads: Lead[];
  accessibleLeads: Lead[];
  addLead: (lead: Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'ownerId' | 'ownerName'>) => Lead;
  updateLead: (id: string, updates: Partial<Lead>) => void;
  deleteLead: (id: string) => void;
  updateLeadStage: (id: string, newStage: PipelineStage) => void;
  reassignLead: (leadId: string, newOwnerId: string) => void;
  checkDuplicateLead: (phone: string, email: string, company: string, excludeId?: string) => Lead | undefined;

  // Pricing
  pricingHistory: PricingEntry[];
  addPricingEntry: (leadId: string, amount: number, discountAmount: number, notes?: string) => void;

  // Follow-ups
  followUps: FollowUp[];
  accessibleFollowUps: FollowUp[];
  addFollowUp: (followUp: Omit<FollowUp, 'id' | 'createdAt' | 'userId' | 'userName' | 'status'>) => void;
  completeFollowUp: (id: string, notes?: string) => void;
  rescheduleFollowUp: (id: string, dueDate: string, dueTime?: string) => void;

  // Meetings
  meetings: Meeting[];
  accessibleMeetings: Meeting[];
  addMeeting: (meeting: Omit<Meeting, 'id' | 'createdAt' | 'userId' | 'userName'>) => Meeting;
  updateMeetingDebrief: (id: string, debrief: Partial<Meeting>) => void;
  cancelMeeting: (id: string) => void;

  // Activities
  activities: Activity[];
  getLeadActivities: (leadId: string) => Activity[];
  addActivity: (activity: Omit<Activity, 'id' | 'createdAt' | 'userId' | 'userName'>) => void;

  // Audit Logs (Admin only)
  auditLogs: AuditLog[];

  // Notifications
  notifications: Notification[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  unreadCount: number;

  // Admin filter: "ALL" | "MY_LEADS" | "EMPLOYEE"
  adminLeadFilter: 'ALL' | 'MY_LEADS' | string;
  setAdminLeadFilter: (filter: 'ALL' | 'MY_LEADS' | string) => void;
}

const CRMDataContext = createContext<CRMDataContextType | undefined>(undefined);

export const CRMDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser: authUser, isAdmin, users } = useAuth();
  // Mutations only run for signed-in users; fall back to a system actor rather than crashing.
  const currentUser = (authUser ?? { id: 'system', name: 'System', email: '', role: 'SALES_EXECUTIVE' }) as User;

  // Load from local storage or mock
  const [leads, setLeads] = useState<Lead[]>(() => {
    if (isSupabaseEnabled) return [];
    const saved = localStorage.getItem('sarvopaya_leads');
    return saved ? JSON.parse(saved) : INITIAL_LEADS;
  });

  const [pricingHistory, setPricingHistory] = useState<PricingEntry[]>(() => {
    if (isSupabaseEnabled) return [];
    const saved = localStorage.getItem('sarvopaya_pricing');
    return saved ? JSON.parse(saved) : INITIAL_PRICING_HISTORY;
  });

  const [followUps, setFollowUps] = useState<FollowUp[]>(() => {
    if (isSupabaseEnabled) return [];
    const saved = localStorage.getItem('sarvopaya_followups');
    return saved ? JSON.parse(saved) : INITIAL_FOLLOW_UPS;
  });

  const [meetings, setMeetings] = useState<Meeting[]>(() => {
    if (isSupabaseEnabled) return [];
    const saved = localStorage.getItem('sarvopaya_meetings');
    return saved ? JSON.parse(saved) : INITIAL_MEETINGS;
  });

  const [activities, setActivities] = useState<Activity[]>(() => {
    if (isSupabaseEnabled) return [];
    const saved = localStorage.getItem('sarvopaya_activities');
    return saved ? JSON.parse(saved) : INITIAL_ACTIVITIES;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    if (isSupabaseEnabled) return [];
    const saved = localStorage.getItem('sarvopaya_audit_logs');
    return saved ? JSON.parse(saved) : INITIAL_AUDIT_LOGS;
  });

  const [notifications, setNotifications] = useState<Notification[]>(() => {
    if (isSupabaseEnabled) return [];
    const saved = localStorage.getItem('sarvopaya_notifications');
    return saved ? JSON.parse(saved) : INITIAL_NOTIFICATIONS;
  });

  const [adminLeadFilter, setAdminLeadFilter] = useState<'ALL' | 'MY_LEADS' | string>('ALL');

  // Sync to local storage
  useEffect(() => {
    if (!isSupabaseEnabled) localStorage.setItem('sarvopaya_leads', JSON.stringify(leads));
  }, [leads]);

  useEffect(() => {
    if (!isSupabaseEnabled) localStorage.setItem('sarvopaya_pricing', JSON.stringify(pricingHistory));
  }, [pricingHistory]);

  useEffect(() => {
    if (!isSupabaseEnabled) localStorage.setItem('sarvopaya_followups', JSON.stringify(followUps));
  }, [followUps]);

  useEffect(() => {
    if (!isSupabaseEnabled) localStorage.setItem('sarvopaya_meetings', JSON.stringify(meetings));
  }, [meetings]);

  useEffect(() => {
    if (!isSupabaseEnabled) localStorage.setItem('sarvopaya_activities', JSON.stringify(activities));
  }, [activities]);

  useEffect(() => {
    if (!isSupabaseEnabled) localStorage.setItem('sarvopaya_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    if (!isSupabaseEnabled) localStorage.setItem('sarvopaya_notifications', JSON.stringify(notifications));
  }, [notifications]);

  // Supabase mode: mirror every state array to its table (no-op in local mode).
  const syncOn = isSupabaseEnabled && !!authUser && authUser.status === 'ACTIVE';
  useSupabaseSync<Lead>(SPECS.leads, leads, setLeads, syncOn);
  useSupabaseSync<FollowUp>(SPECS.followUps, followUps, setFollowUps, syncOn);
  useSupabaseSync<Meeting>(SPECS.meetings, meetings, setMeetings, syncOn);
  useSupabaseSync<Activity>(SPECS.activities, activities, setActivities, syncOn);
  useSupabaseSync<Notification>(SPECS.notifications, notifications, setNotifications, syncOn);
  useSupabaseSync<AuditLog>(SPECS.auditLogs, auditLogs, setAuditLogs, syncOn);
  useSupabaseSync<PricingEntry>(SPECS.pricing, pricingHistory, setPricingHistory, syncOn);

  // STRICT RBAC FILTERING:
  // If user is ADMIN: accesses according to adminLeadFilter
  // If user is SALES_EXECUTIVE: CAN ONLY ACCESS leads where ownerId === currentUser.id
  const accessibleLeads = leads.filter((lead) => {
    if (!authUser) return false;
    if (isAdmin) {
      if (adminLeadFilter === 'MY_LEADS') {
        return lead.ownerId === currentUser.id;
      }
      if (adminLeadFilter !== 'ALL') {
        return lead.ownerId === adminLeadFilter;
      }
      return true;
    }
    // Sales Executive restriction: Can ONLY see their own assigned leads
    return lead.ownerId === currentUser.id;
  });

  const accessibleFollowUps = followUps.filter((fu) => {
    if (!authUser) return false;
    if (isAdmin) return true;
    return fu.userId === currentUser.id;
  });

  const accessibleMeetings = meetings.filter((m) => {
    if (!authUser) return false;
    if (isAdmin) return true;
    return m.userId === currentUser.id;
  });

  // Duplicate Check
  const checkDuplicateLead = (phone: string, email: string, company: string, excludeId?: string): Lead | undefined => {
    const cleanPhone = phone?.replace(/\D/g, '');
    const cleanEmail = email?.trim().toLowerCase();
    const cleanCompany = company?.trim().toLowerCase();

    return leads.find((l) => {
      if (excludeId && l.id === excludeId) return false;
      const pMatch = cleanPhone && l.phone?.replace(/\D/g, '') === cleanPhone;
      const eMatch = cleanEmail && l.email?.trim().toLowerCase() === cleanEmail;
      const cMatch = cleanCompany && l.company?.trim().toLowerCase() === cleanCompany;
      return pMatch || eMatch || cMatch;
    });
  };

  // Add Lead
  const addLead = (leadData: Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'ownerId' | 'ownerName'>): Lead => {
    const ownerId = currentUser?.id || 'user-admin';
    const ownerName = currentUser?.name || 'Administrator';

    const newLead: Lead = {
      ...leadData,
      id: `lead-${Date.now()}`,
      ownerId,
      ownerName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setLeads((prev) => [newLead, ...prev]);

    // Initial Pricing Record
    if (newLead.initialPricePitched > 0) {
      const newPricing: PricingEntry = {
        id: `pr-${Date.now()}`,
        leadId: newLead.id,
        amount: newLead.initialPricePitched,
        currency: newLead.currency || 'INR',
        discountAmount: newLead.discountOffered || 0,
        discountPercentage: newLead.discountPercentage || 0,
        notes: 'Initial deal pricing setup',
        createdBy: ownerId,
        createdByName: ownerName,
        createdAt: new Date().toISOString(),
      };
      setPricingHistory((prev) => [newPricing, ...prev]);
    }

    // Auto Activity
    const newActivity: Activity = {
      id: `act-${Date.now()}`,
      leadId: newLead.id,
      userId: currentUser.id,
      userName: currentUser.name,
      type: 'NOTE',
      title: 'Lead Created',
      description: `New lead created from ${newLead.source} by ${currentUser.name}. Stage: ${newLead.stage}`,
      createdAt: new Date().toISOString(),
    };
    setActivities((prev) => [newActivity, ...prev]);

    // Audit Log
    const newAudit: AuditLog = {
      id: `log-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      entityType: 'LEAD',
      entityId: newLead.id,
      entityName: newLead.company,
      action: 'Created New Lead',
      oldValue: '—',
      newValue: `${newLead.company} (${newLead.name})`,
      createdAt: new Date().toISOString(),
    };
    setAuditLogs((prev) => [newAudit, ...prev]);

    // Dispatch Firebase Cloud Function Email Alert to assigned employee
    const assignedUser = users.find((u) => u.id === ownerId);
    if (assignedUser) {
      EmailNotificationService.triggerLeadAssignedAlert(
        newLead,
        assignedUser,
        currentUser?.name || 'Administrator'
      );
    }

    return newLead;
  };

  // Update Lead
  const updateLead = (id: string, updates: Partial<Lead>) => {
    const existing = leads.find((l) => l.id === id);
    if (!existing) return;

    const updated: Lead = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    const nowIso = updated.updatedAt;

    setLeads((prev) => prev.map((l) => (l.id === id ? updated : l)));

    // Keep denormalized snapshots on follow-ups and meetings aligned when identity fields change
    const identityChanged =
      (updates.company !== undefined && updates.company !== existing.company) ||
      (updates.name !== undefined && updates.name !== existing.name) ||
      (updates.phone !== undefined && updates.phone !== existing.phone) ||
      (updates.email !== undefined && updates.email !== existing.email);

    if (identityChanged) {
      setFollowUps((prev) =>
        prev.map((f) =>
          f.leadId === id
            ? {
                ...f,
                leadCompany: updated.company,
                leadName: updated.name,
                leadPhone: updated.phone,
              }
            : f
        )
      );
      setMeetings((prev) =>
        prev.map((m) =>
          m.leadId === id
            ? {
                ...m,
                leadCompany: updated.company,
                leadName: updated.name,
                leadEmail: updated.email,
              }
            : m
        )
      );
    }

    // Check for status changes for activity feed and audit
    if (updates.status !== undefined && updates.status !== existing.status) {
      const act: Activity = {
        id: `act-${Date.now()}`,
        leadId: existing.id,
        userId: currentUser.id,
        userName: currentUser.name,
        type: 'STATUS_CHANGE',
        title: `Status: ${updates.status}`,
        description: `Status changed from "${existing.status}" to "${updates.status}" by ${currentUser.name}.`,
        createdAt: nowIso,
      };
      setActivities((aPrev) => [act, ...aPrev]);

      setAuditLogs((aPrev) => [
        {
          id: `log-${Date.now()}`,
          userId: currentUser.id,
          userName: currentUser.name,
          entityType: 'LEAD',
          entityId: existing.id,
          entityName: updated.company,
          action: 'Lead Status Updated',
          oldValue: existing.status,
          newValue: updates.status || '',
          createdAt: nowIso,
        },
        ...aPrev,
      ]);
    }

    // Check for stage changes for activity feed (if changed via updateLead)
    if (updates.stage !== undefined && updates.stage !== existing.stage) {
      const act: Activity = {
        id: `act-${Date.now() + 1}`,
        leadId: existing.id,
        userId: currentUser.id,
        userName: currentUser.name,
        type: 'STAGE_CHANGE',
        title: `Stage: ${updates.stage.replace(/_/g, ' ')}`,
        description: `Stage shifted from ${existing.stage.replace(/_/g, ' ')} to ${updates.stage.replace(/_/g, ' ')}.`,
        createdAt: nowIso,
      };
      setActivities((aPrev) => [act, ...aPrev]);
    }

    // Check for deal value changes for audit
    if (updates.dealValue !== undefined && updates.dealValue !== existing.dealValue) {
      setAuditLogs((aPrev) => [
        {
          id: `log-${Date.now() + 2}`,
          userId: currentUser.id,
          userName: currentUser.name,
          entityType: 'PRICING',
          entityId: existing.id,
          entityName: updated.company,
          action: 'Deal Value Changed',
          oldValue: `${existing.currency} ${existing.dealValue.toLocaleString()}`,
          newValue: `${updated.currency} ${updated.dealValue.toLocaleString()}`,
          createdAt: nowIso,
        },
        ...aPrev,
      ]);
    }

    // Audit changes to core lead details (avoid duplicating status/stage/pricing logs)
    const detailFields: [keyof Lead, string][] = [
      ['company', 'company'],
      ['name', 'contact name'],
      ['phone', 'phone'],
      ['whatsapp', 'WhatsApp'],
      ['email', 'email'],
      ['website', 'website'],
      ['source', 'source'],
      ['priority', 'priority'],
      ['industry', 'industry'],
      ['productServiceRequired', 'solution'],
      ['requirement', 'requirement'],
      ['estimatedBudget', 'budget'],
      ['expectedPurchaseTimeline', 'timeline'],
      ['decisionMaker', 'decision maker'],
      ['expectedClosingDate', 'close date'],
      ['probability', 'probability'],
      ['paymentTerms', 'payment terms'],
      ['competitorName', 'competitor'],
      ['timezone', 'timezone'],
      ['country', 'country'],
      ['state', 'state'],
      ['city', 'city'],
      ['postalCode', 'pincode'],
      ['fullAddress', 'address'],
    ];
    const changedLabels = detailFields
      .filter(([key]) => updates[key] !== undefined && updates[key] !== existing[key])
      .map(([, label]) => label);

    if (changedLabels.length > 0 && !(updates.stage !== undefined && updates.stage !== existing.stage)) {
      setAuditLogs((aPrev) => [
        {
          id: `log-${Date.now() + 3}`,
          userId: currentUser.id,
          userName: currentUser.name,
          entityType: 'LEAD',
          entityId: existing.id,
          entityName: updated.company,
          action: 'Lead Details Updated',
          details: `Updated: ${changedLabels.join(', ')}`,
          createdAt: nowIso,
        },
        ...aPrev,
      ]);
    }
  };

  const deleteLead = (id: string) => {
    const target = leads.find((l) => l.id === id);
    if (!target) return;

    const removedFollowUps = followUps.filter((f) => f.leadId === id).length;
    const removedMeetings = meetings.filter((m) => m.leadId === id).length;
    const removedActivities = activities.filter((a) => a.leadId === id).length;
    const removedPricing = pricingHistory.filter((p) => p.leadId === id).length;

    setLeads((prev) => prev.filter((l) => l.id !== id));
    setFollowUps((prev) => prev.filter((f) => f.leadId !== id));
    setMeetings((prev) => prev.filter((m) => m.leadId !== id));
    setActivities((prev) => prev.filter((a) => a.leadId !== id));
    setPricingHistory((prev) => prev.filter((p) => p.leadId !== id));

    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        userId: currentUser.id,
        userName: currentUser.name,
        entityType: 'LEAD',
        entityId: target.id,
        entityName: target.company,
        action: 'Lead Deleted',
        oldValue: target.stage,
        details: `Deleted "${target.company}" (${target.name}) along with ${removedFollowUps} follow-up(s), ${removedMeetings} meeting(s), ${removedActivities} activit(y/ies), and ${removedPricing} pricing entry/entries.`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  // Drag and drop stage change with activity recording
  const updateLeadStage = (id: string, newStage: PipelineStage) => {
    const targetLead = leads.find((l) => l.id === id);
    if (!targetLead || targetLead.stage === newStage) return;

    const oldStage = targetLead.stage;
    updateLead(id, { stage: newStage });

    // Activity
    const act: Activity = {
      id: `act-${Date.now()}`,
      leadId: id,
      userId: currentUser.id,
      userName: currentUser.name,
      type: 'STAGE_CHANGE',
      title: 'Stage Moved',
      description: `Moved stage from ${oldStage.replace('_', ' ')} to ${newStage.replace('_', ' ')}`,
      createdAt: new Date().toISOString(),
    };
    setActivities((prev) => [act, ...prev]);

    // Audit
    const audit: AuditLog = {
      id: `log-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      entityType: 'STATUS',
      entityId: id,
      entityName: targetLead.company,
      action: 'Pipeline Stage Updated',
      oldValue: oldStage,
      newValue: newStage,
      createdAt: new Date().toISOString(),
    };
    setAuditLogs((prev) => [audit, ...prev]);

    // Dispatch Discord Webhook Notification
    DiscordNotificationService.notifyStageChange(
      { ...targetLead, stage: newStage },
      oldStage,
      newStage,
      { name: currentUser.name, email: currentUser.email }
    );
  };

  // Admin reassign lead
  const reassignLead = (leadId: string, newOwnerId: string) => {
    const targetUser = users.find((u) => u.id === newOwnerId);
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetUser || !targetLead) return;

    const oldOwnerName = targetLead.ownerName;

    updateLead(leadId, {
      ownerId: targetUser.id,
      ownerName: targetUser.name,
    });

    // Notify new owner
    const newNotif: Notification = {
      id: `notif-${Date.now()}`,
      userId: targetUser.id,
      title: 'New Lead Assigned to You',
      message: `${targetLead.company} (${targetLead.name}) was assigned to you by ${currentUser.name}.`,
      type: 'ASSIGNMENT',
      read: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [newNotif, ...prev]);

    // Dispatch Firebase Cloud Function Email Alert to employee's official email
    EmailNotificationService.triggerLeadAssignedAlert(
      { ...targetLead, ownerId: targetUser.id, ownerName: targetUser.name },
      targetUser,
      currentUser.name
    );

    // Activity
    const act: Activity = {
      id: `act-${Date.now()}`,
      leadId: leadId,
      userId: currentUser.id,
      userName: currentUser.name,
      type: 'ASSIGNMENT',
      title: 'Ownership Reassigned',
      description: `Assigned to ${targetUser.name} by ${currentUser.name} (Previously: ${oldOwnerName})`,
      createdAt: new Date().toISOString(),
    };
    setActivities((prev) => [act, ...prev]);

    // Audit Log
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        userId: currentUser.id,
        userName: currentUser.name,
        entityType: 'ASSIGNMENT',
        entityId: leadId,
        entityName: targetLead.company,
        action: 'Lead Owner Reassigned',
        oldValue: oldOwnerName,
        newValue: targetUser.name,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  // Add Pricing Record
  const addPricingEntry = (leadId: string, amount: number, discountAmount: number = 0, notes?: string) => {
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetLead) return;

    const discountPercentage = amount > 0 ? (discountAmount / amount) * 100 : 0;
    const finalDealValue = Math.max(0, amount - discountAmount);

    const newPricing: PricingEntry = {
      id: `pr-${Date.now()}`,
      leadId,
      amount,
      currency: targetLead.currency || 'INR',
      discountAmount,
      discountPercentage: Math.round(discountPercentage * 10) / 10,
      notes,
      createdBy: currentUser.id,
      createdByName: currentUser.name,
      createdAt: new Date().toISOString(),
    };

    setPricingHistory((prev) => [newPricing, ...prev]);

    // Update lead values
    updateLead(leadId, {
      latestPricePitched: amount,
      discountOffered: discountAmount,
      discountPercentage: Math.round(discountPercentage * 10) / 10,
      dealValue: finalDealValue,
      expectedRevenue: Math.round(finalDealValue * (targetLead.probability / 100)),
    });

    // Add activity
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        leadId,
        userId: currentUser.id,
        userName: currentUser.name,
        type: 'PRICE_UPDATE',
        title: 'Pricing Revision Logged',
        description: `Pitched: ${targetLead.currency} ${amount.toLocaleString()}${discountAmount > 0 ? ` (Discount: ${targetLead.currency} ${discountAmount.toLocaleString()})` : ''}. ${notes || ''}`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  // Follow-ups
  const addFollowUp = (data: Omit<FollowUp, 'id' | 'createdAt' | 'userId' | 'userName' | 'status'>) => {
    const newFU: FollowUp = {
      ...data,
      id: `fu-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    setFollowUps((prev) => [newFU, ...prev]);

    // Update lead next follow up snapshot
    updateLead(data.leadId, {
      nextAction: data.action,
      nextFollowUpDate: data.dueDate,
      nextFollowUpTime: data.dueTime,
    });

    // Activity
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        leadId: data.leadId,
        userId: currentUser.id,
        userName: currentUser.name,
        type: 'FOLLOW_UP',
        title: `Follow-up Scheduled: ${data.action}`,
        description: `Scheduled for ${data.dueDate} at ${data.dueTime}. Note: ${data.notes || 'None'}`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const rescheduleFollowUp = (id: string, dueDate: string, dueTime?: string) => {
    const target = followUps.find((f) => f.id === id);
    if (!target || target.status === 'COMPLETED') return;
    const time = dueTime || target.dueTime;
    setFollowUps((prev) =>
      prev.map((f) => (f.id === id ? { ...f, dueDate, dueTime: time, status: 'PENDING' as const } : f))
    );
    updateLead(target.leadId, { nextAction: target.action, nextFollowUpDate: dueDate, nextFollowUpTime: time });
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        leadId: target.leadId,
        userId: currentUser.id,
        userName: currentUser.name,
        type: 'FOLLOW_UP',
        title: `Follow-up Rescheduled: ${target.action}`,
        description: `Moved from ${target.dueDate} to ${dueDate} at ${time}.`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const completeFollowUp = (id: string, notes?: string) => {
    setFollowUps((prev) =>
      prev.map((fu) => {
        if (fu.id === id) {
          const updated = {
            ...fu,
            status: 'COMPLETED' as const,
            completedAt: new Date().toISOString(),
            completedNotes: notes,
          };

          // Record in activity
          setActivities((aPrev) => [
            {
              id: `act-${Date.now()}`,
              leadId: fu.leadId,
              userId: currentUser.id,
              userName: currentUser.name,
              type: 'FOLLOW_UP',
              title: `Follow-up Completed: ${fu.action}`,
              description: notes || 'Completed as scheduled.',
              createdAt: new Date().toISOString(),
            },
            ...aPrev,
          ]);

          return updated;
        }
        return fu;
      })
    );
  };

  // Meetings
  const addMeeting = (data: Omit<Meeting, 'id' | 'createdAt' | 'userId' | 'userName'>): Meeting => {
    const newMeeting: Meeting = {
      ...data,
      id: `meet-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      googleCalendarEventId: `gcal-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    setMeetings((prev) => [newMeeting, ...prev]);

    // Lead stage & snapshot
    updateLead(data.leadId, {
      stage: 'MEETING_SCHEDULED',
      status: 'Meeting Pending',
    });

    // Activity
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        leadId: data.leadId,
        userId: currentUser.id,
        userName: currentUser.name,
        type: 'MEETING',
        title: `Meeting Scheduled: ${data.title}`,
        description: `${data.meetingType} on ${data.date} at ${data.time} (${data.clientTimezone}).`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);

    // Dispatch Firebase Cloud Function Approaching Meeting Alert to host employee
    const hostUser = users.find((u) => u.id === currentUser.id);
    if (hostUser) {
      EmailNotificationService.triggerApproachingMeetingAlert(newMeeting, hostUser, 15);
    }

    return newMeeting;
  };

  const updateMeetingDebrief = (id: string, debrief: Partial<Meeting>) => {
    setMeetings((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          const updated = { ...m, ...debrief, status: 'Completed' as const };

          // Activity
          setActivities((aPrev) => [
            {
              id: `act-${Date.now()}`,
              leadId: m.leadId,
              userId: currentUser.id,
              userName: currentUser.name,
              type: 'MEETING',
              title: `Meeting Debrief: ${m.title}`,
              description: `Summary: ${debrief.summary || 'Completed'}. Client Interest: ${debrief.clientInterest || 'N/A'}. Next Step: ${debrief.nextStep || 'Follow-up'}`,
              createdAt: new Date().toISOString(),
            },
            ...aPrev,
          ]);

          return updated;
        }
        return m;
      })
    );
  };

  const cancelMeeting = (id: string) => {
    const target = meetings.find((m) => m.id === id);
    if (!target || target.status === 'Cancelled') return;
    setMeetings((prev) => prev.map((m) => (m.id === id ? { ...m, status: 'Cancelled' as const } : m)));
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        leadId: target.leadId,
        userId: currentUser.id,
        userName: currentUser.name,
        type: 'MEETING',
        title: `Meeting Cancelled: ${target.title}`,
        description: `${target.meetingType} planned for ${target.date} at ${target.time} was cancelled.`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const getLeadActivities = (leadId: string): Activity[] => {
    return activities.filter((a) => a.leadId === leadId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  };

  const addActivity = (data: Omit<Activity, 'id' | 'createdAt' | 'userId' | 'userName'>) => {
    const newAct: Activity = {
      ...data,
      id: `act-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      createdAt: new Date().toISOString(),
    };
    setActivities((prev) => [newAct, ...prev]);
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) =>
      prev.map((n) => (!n.read && (n.userId === currentUser.id || isAdmin) ? { ...n, read: true } : n))
    );
  };

  const unreadCount = notifications.filter(
    (n) => !n.read && (n.userId === currentUser.id || isAdmin)
  ).length;

  return (
    <CRMDataContext.Provider
      value={{
        leads,
        accessibleLeads,
        addLead,
        updateLead,
        deleteLead,
        updateLeadStage,
        reassignLead,
        checkDuplicateLead,
        pricingHistory,
        addPricingEntry,
        followUps,
        accessibleFollowUps,
        addFollowUp,
        completeFollowUp,
        rescheduleFollowUp,
        meetings,
        accessibleMeetings,
        addMeeting,
        updateMeetingDebrief,
        cancelMeeting,
        activities,
        getLeadActivities,
        addActivity,
        auditLogs,
        notifications,
        markNotificationRead,
        markAllNotificationsRead,
        unreadCount,
        adminLeadFilter,
        setAdminLeadFilter,
      }}
    >
      {children}
    </CRMDataContext.Provider>
  );
};

export const useCRMData = () => {
  const context = useContext(CRMDataContext);
  if (!context) {
    throw new Error('useCRMData must be used within a CRMDataProvider');
  }
  return context;
};
