export type UserRole = 'ADMIN' | 'SALES_EXECUTIVE';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING_APPROVAL';

export interface User {
  id: string;
  name: string;
  email: string; // Mandatory official corporate email credential
  phone: string;
  role: UserRole;
  avatar: string;
  status: UserStatus;
  title: string;
  username: string; // Login handle / ID
  passwordHash?: string; // PBKDF2-SHA256, base64
  passwordSalt?: string; // per-user random salt, base64
  mustChangePassword?: boolean; // set when an admin issues a temporary password
  /** @deprecated legacy plaintext from old browser storage; migrated to a hash on load and then removed */
  password?: string;
  lastLogin?: string;
  approvedBy?: string; // ID of admin who approved access
  approvedAt?: string; // Timestamp of admin authorization
  requestedAt?: string;
}

export type PipelineStage = 
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'MEETING_SCHEDULED'
  | 'PROPOSAL_SENT'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST';

export type LeadStatus =
  | 'New Lead'
  | 'Contacted'
  | 'Interested'
  | 'Highly Interested'
  | 'Waiting for Response'
  | 'Meeting Pending'
  | 'Meeting Completed'
  | 'Proposal Sent'
  | 'Price Discussion'
  | 'Negotiation'
  | 'Decision Pending'
  | 'Won'
  | 'Lost'
  | 'On Hold';

export type LeadPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type LeadSource =
  | 'Website'
  | 'Google'
  | 'Instagram'
  | 'Facebook'
  | 'LinkedIn'
  | 'WhatsApp'
  | 'Referral'
  | 'Cold Call'
  | 'Email'
  | 'Advertisement'
  | 'Exhibition/Event'
  | 'Existing Client'
  | 'Other';

export type LostReason =
  | 'Price Too High'
  | 'Competitor Selected'
  | 'No Requirement'
  | 'Budget Issue'
  | 'Timing Issue'
  | 'No Response'
  | 'Internal Decision'
  | 'Project Cancelled'
  | 'Location Issue'
  | 'Other';

export interface PricingEntry {
  id: string;
  leadId: string;
  amount: number;
  currency: string;
  discountAmount?: number;
  discountPercentage?: number;
  notes?: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export type FollowUpAction =
  | 'Call'
  | 'WhatsApp'
  | 'Email'
  | 'Send Proposal'
  | 'Send Catalogue'
  | 'Schedule Meeting'
  | 'Price Follow-up'
  | 'Internal Discussion'
  | 'Other';

export interface FollowUp {
  id: string;
  leadId: string;
  leadName: string;
  leadCompany: string;
  leadPhone?: string;
  userId: string;
  userName: string;
  action: FollowUpAction;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:mm
  priority?: LeadPriority;
  notes: string;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED' | 'OVERDUE';
  completedAt?: string;
  completedNotes?: string;
  createdAt: string;
}

export type MeetingType = 'Google Meet' | 'Phone Call' | 'Office' | 'Client Location';

export interface Meeting {
  id: string;
  leadId: string;
  leadName: string;
  leadCompany: string;
  leadEmail?: string;
  userId: string;
  userName: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm (start, in the rep's timezone)
  durationMinutes: number;
  clientTimezone?: string;
  meetingType: MeetingType;
  googleMeetUrl?: string;
  location?: string;
  attendees?: string[];
  notes?: string;
  status: 'Scheduled' | 'Completed' | 'Rescheduled' | 'Cancelled';
  // Post-meeting debrief
  summary?: string;
  clientInterest?: string;
  nextStep?: string;
  objections?: string;
  googleCalendarEventId?: string;
  createdAt: string;
}

export interface Activity {
  id: string;
  leadId: string;
  userId: string;
  userName: string;
  type: 
    | 'STAGE_CHANGE'
    | 'STATUS_CHANGE'
    | 'CALL'
    | 'WHATSAPP'
    | 'EMAIL'
    | 'MEETING'
    | 'NOTE'
    | 'PRICING_UPDATE'
    | 'PRICE_UPDATE'
    | 'PROPOSAL'
    | 'QUOTATION'
    | 'FOLLOW_UP'
    | 'ASSIGNMENT'
    | 'TASK_COMPLETED';
  title?: string;
  description: string;
  createdAt: string;
  timestamp?: string;
  metadata?: Record<string, any>;
}

export interface Lead {
  id: string;
  // Basic Information
  name: string;
  company: string;
  contactPerson: string;
  phone: string;
  whatsapp: string;
  email: string;
  website?: string;
  
  // Geographic & Timezone
  country: string;
  state?: string;
  city: string;
  postalCode?: string;
  fullAddress?: string;
  latitude?: number;
  longitude?: number;
  mapsLocationUrl?: string;
  timezone: string; // e.g. "Asia/Kolkata", "America/New_York"
  
  // Qualification & Industry
  source: LeadSource;
  industry?: string;
  businessType?: string;
  clientType?: string;
  requirement: string;
  productServiceRequired: string;
  estimatedBudget: number;
  decisionMaker: string;
  numberOfDecisionMakers?: number;
  expectedPurchaseTimeline?: string;
  priority: LeadPriority;

  // Pricing & Commercials
  initialPricePitched: number;
  latestPricePitched: number;
  currency: string;
  dealValue: number;
  expectedRevenue?: number;
  discountOffered: number;
  discountPercentage: number;
  competitorInvolved?: boolean;
  competitorName?: string;

  // Pipeline Status
  stage: PipelineStage;
  status: LeadStatus;
  proposalStatus?: string;
  quotationStatus?: string;
  probability: number;
  expectedClosingDate?: string;
  paymentTerms?: string;

  // Loss Analysis
  lostReason?: LostReason;
  lostNotes?: string;

  // Ownership & Assignment
  ownerId: string;
  ownerName: string;

  // Next Action Scheduling
  nextAction?: string;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;

  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'FOLLOW_UP' | 'MEETING' | 'APPROVAL' | 'SYSTEM' | 'DEAL_WON' | 'ASSIGNMENT' | 'ALERT';
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entityType: 'LEAD' | 'USER' | 'MEETING' | 'PRICING' | 'AUTH' | 'STATUS' | 'ASSIGNMENT';
  entityId: string;
  entityName?: string;
  oldValue?: string;
  newValue?: string;
  details?: string;
  createdAt: string;
}

export type ActivityType = Activity['type'];
