/**
 * API types for the frontend
 */

export type EmailCategoryType = 
  | 'event_inquiry'
  | 'booking_confirmation'
  | 'technical_question'
  | 'participant_query'
  | 'vendor_communication'
  | 'manual_review';

export type DraftStatus = 
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'edited'
  | 'sent';

export interface DraftResponse {
  id: string;
  emailId: string;
  subject: string;
  body: string;
  generatedAt: string;
  status: DraftStatus;
  confidence?: number;
  reviewedBy?: string;
  reviewedAt?: string;
  finalBody?: string;
  sentMessageId?: string;
  autoSent: boolean;
  email?: {
    id: string;
    fromAddress: string;
    subject: string;
    body: string;
    receivedAt: string;
    category?: EmailCategoryType;
  };
}

export interface DraftFilters {
  category?: EmailCategoryType;
  confidenceMin?: number;
  dateFrom?: string;
  dateTo?: string;
  status?: DraftStatus;
  limit?: number;
  offset?: number;
}

export interface DraftsResponse {
  drafts: DraftResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface CurrentMetrics {
  pendingDrafts: number;
  totalDraftsGenerated: number;
  approvalRate: number;
  avgEditDistance: number;
  autoSentCount: number;
  categoryBreakdown: Array<{ category: string; count: number }>;
}

export interface MetricsReport {
  timeRange: {
    startDate: string;
    endDate: string;
  };
  totalEmailsProcessed: number;
  categorization: {
    accuracy: number;
    byCategory: Record<string, number>;
  };
  responses: {
    totalGenerated: number;
    approvalRate: number;
    autoSentCount: number;
    avgResponseTime: number;
  };
  timeSaved: {
    estimatedHours: number;
    emailsAutomated: number;
  };
}

export interface CategoryApprovalRates {
  category: EmailCategoryType;
  total: number;
  approved: number;
  edited: number;
  rejected: number;
  approvalRate: number;
}
