/**
 * Core data interfaces for the AI Email Automation Assistant
 * These interfaces define the structure of data entities used throughout the application
 */

// ============================================================================
// EMAIL INTERFACES
// ============================================================================

export interface Email {
  id: string;
  threadId: string;
  userId: string;
  fromAddress: string;
  toAddress: string;
  subject: string;
  body: string;
  receivedAt: Date;
  processedAt?: Date;
  category?: EmailCategoryType;
  categoryConfidence?: number;
  status: EmailStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type EmailCategoryType = 
  | 'event_inquiry'
  | 'booking_confirmation'
  | 'technical_question'
  | 'participant_query'
  | 'vendor_communication'
  | 'manual_review';

export type EmailStatus = 
  | 'received'
  | 'processing'
  | 'categorized'
  | 'draft_generated'
  | 'sent'
  | 'failed'
  | 'manual_review';

export interface EmailCategory {
  category: EmailCategoryType;
  confidence: number; // 0-1
  reasoning?: string;
}

// ============================================================================
// DRAFT RESPONSE INTERFACES
// ============================================================================

export interface DraftResponse {
  id: string;
  emailId: string;
  subject: string;
  body: string;
  generatedAt: Date;
  status: DraftStatus;
  confidence?: number;
  reviewedBy?: string;
  reviewedAt?: Date;
  finalBody?: string;
  sentMessageId?: string;
  autoSent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type DraftStatus = 
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'edited'
  | 'sent';

// ============================================================================
// RESPONSE TEMPLATE INTERFACES
// ============================================================================

export interface ResponseTemplate {
  id: string;
  category: EmailCategoryType;
  template: string;
  variables: string[];
  usageCount: number;
  approvalCount: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface TemplateVariable {
  name: string;
  value: string;
}

// ============================================================================
// FEEDBACK HISTORY INTERFACES
// ============================================================================

export interface FeedbackHistory {
  id: string;
  draftId: string;
  action: FeedbackAction;
  originalResponse: string;
  finalResponse?: string;
  editDistance?: number;
  rejectionReason?: string;
  reviewedBy: string;
  reviewedAt: Date;
  processedForLearning: boolean;
  createdAt: Date;
}

export type FeedbackAction = 'approved' | 'edited' | 'rejected';

export interface TextDiff {
  type: 'addition' | 'deletion' | 'modification';
  originalText: string;
  newText: string;
  position: number;
}

// ============================================================================
// USER PREFERENCES INTERFACES
// ============================================================================

export interface UserPreferences {
  userId: string;
  autoSendCategories: EmailCategoryType[];
  notificationSettings?: NotificationSettings;
  gmailTokens?: GmailTokens;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationSettings {
  emailNotifications: boolean;
  draftReadyNotifications: boolean;
  autoSendNotifications: boolean;
  errorNotifications: boolean;
}

export interface GmailTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scope: string[];
}

// ============================================================================
// PROCESSING RESULT INTERFACES
// ============================================================================

export interface ProcessingResult {
  email: Email;
  category: EmailCategory;
  action: ProcessingAction;
  queuedForResponse: boolean;
}

export type ProcessingAction = 'generate_draft' | 'auto_send' | 'manual_review';

// ============================================================================
// DATABASE QUERY INTERFACES
// ============================================================================

export interface CreateEmailData {
  id: string;
  threadId: string;
  userId: string;
  fromAddress: string;
  toAddress: string;
  subject: string;
  body: string;
  receivedAt: Date;
  status: EmailStatus;
}

export interface UpdateEmailData {
  processedAt?: Date;
  category?: EmailCategoryType;
  categoryConfidence?: number;
  status?: EmailStatus;
}

export interface CreateDraftResponseData {
  emailId: string;
  subject: string;
  body: string;
  confidence?: number;
  status: DraftStatus;
  autoSent?: boolean;
}

export interface UpdateDraftResponseData {
  status?: DraftStatus;
  reviewedBy?: string;
  reviewedAt?: Date;
  finalBody?: string;
  sentMessageId?: string;
}

export interface CreateFeedbackData {
  draftId: string;
  action: FeedbackAction;
  originalResponse: string;
  finalResponse?: string;
  editDistance?: number;
  rejectionReason?: string;
  reviewedBy: string;
  reviewedAt: Date;
}

export interface CreateTemplateData {
  category: EmailCategoryType;
  template: string;
  variables: string[];
}

export interface UpdateTemplateData {
  template?: string;
  variables?: string[];
  usageCount?: number;
  approvalCount?: number;
  active?: boolean;
}
