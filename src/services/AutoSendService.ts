/**
 * Auto-Send Service
 * Handles automatic sending of responses for qualified email categories
 */

import {
  Email,
  EmailCategory,
  DraftResponse,
  EmailCategoryType
} from '../models/interfaces';
import {
  EmailRepository,
  DraftResponseRepository,
  UserPreferencesRepository
} from '../models/repositories';
import { GmailIntegrationService } from './GmailIntegrationService';
import { ResponseGeneratorService } from './ResponseGeneratorService';

export interface AutoSendEligibility {
  eligible: boolean;
  reason: string;
  category: EmailCategoryType;
  userId: string;
}

export interface AutoSendResult {
  success: boolean;
  draft: DraftResponse;
  messageId?: string;
  error?: string;
}

export interface AutoSendConfig {
  enabled: boolean;
  requireMinimumApprovalRate: boolean;
  minimumApprovalRate: number;
  requireMinimumSampleSize: boolean;
  minimumSampleSize: number;
}

export class AutoSendService {
  private emailRepository: EmailRepository;
  private draftRepository: DraftResponseRepository;
  private userPreferencesRepository: UserPreferencesRepository;
  private gmailService: GmailIntegrationService;
  private responseGenerator: ResponseGeneratorService;
  private config: AutoSendConfig;

  constructor(
    gmailService: GmailIntegrationService,
    responseGenerator: ResponseGeneratorService,
    emailRepository?: EmailRepository,
    draftRepository?: DraftResponseRepository,
    userPreferencesRepository?: UserPreferencesRepository,
    config?: Partial<AutoSendConfig>
  ) {
    this.gmailService = gmailService;
    this.responseGenerator = responseGenerator;
    this.emailRepository = emailRepository || new EmailRepository();
    this.draftRepository = draftRepository || new DraftResponseRepository();
    this.userPreferencesRepository = userPreferencesRepository || new UserPreferencesRepository();
    
    this.config = {
      enabled: config?.enabled ?? true,
      requireMinimumApprovalRate: config?.requireMinimumApprovalRate ?? true,
      minimumApprovalRate: config?.minimumApprovalRate ?? 0.95,
      requireMinimumSampleSize: config?.requireMinimumSampleSize ?? true,
      minimumSampleSize: config?.minimumSampleSize ?? 50
    };
  }

  /**
   * Check if email is eligible for auto-send
   * @param email - Email to check
   * @param category - Email category
   * @returns Eligibility result
   */
  async checkEligibility(
    email: Email,
    category: EmailCategory
  ): Promise<AutoSendEligibility> {
    const userId = email.userId;
    const categoryType = category.category;

    // Check if auto-send is globally enabled
    if (!this.config.enabled) {
      return {
        eligible: false,
        reason: 'Auto-send is globally disabled',
        category: categoryType,
        userId
      };
    }

    // Check if category is in user's auto-send list
    const isEnabled = await this.userPreferencesRepository.isAutoSendEnabled(
      userId,
      categoryType
    );

    if (!isEnabled) {
      return {
        eligible: false,
        reason: 'Category not enabled for auto-send by user',
        category: categoryType,
        userId
      };
    }

    // Check approval rate if required
    if (this.config.requireMinimumApprovalRate) {
      const approvalRate = await this.getApprovalRateForCategory(userId, categoryType);
      
      if (approvalRate < this.config.minimumApprovalRate) {
        return {
          eligible: false,
          reason: `Approval rate ${(approvalRate * 100).toFixed(1)}% below threshold ${(this.config.minimumApprovalRate * 100).toFixed(1)}%`,
          category: categoryType,
          userId
        };
      }
    }

    // Check sample size if required
    if (this.config.requireMinimumSampleSize) {
      const sampleSize = await this.getSampleSizeForCategory(userId, categoryType);
      
      if (sampleSize < this.config.minimumSampleSize) {
        return {
          eligible: false,
          reason: `Sample size ${sampleSize} below threshold ${this.config.minimumSampleSize}`,
          category: categoryType,
          userId
        };
      }
    }

    return {
      eligible: true,
      reason: 'All eligibility criteria met',
      category: categoryType,
      userId
    };
  }

  /**
   * Process email with auto-send
   * @param email - Email to process
   * @param category - Email category
   * @returns Auto-send result
   */
  async processAutoSend(
    email: Email,
    category: EmailCategory
  ): Promise<AutoSendResult> {
    try {
      // Check eligibility
      const eligibility = await this.checkEligibility(email, category);
      
      if (!eligibility.eligible) {
        return {
          success: false,
          draft: await this.createPendingDraft(email, category),
          error: eligibility.reason
        };
      }

      // Generate response
      const result = await this.responseGenerator.generateDraft(email, category);
      const draft = result.draft;

      // Send email via Gmail
      const sendResult = await this.sendResponse(email, draft);

      // Update draft status
      await this.draftRepository.update(draft.id, {
        status: 'sent',
        sentMessageId: sendResult.messageId
      });

      // Log auto-send
      await this.logAutoSend(draft, sendResult.messageId);

      return {
        success: true,
        draft,
        messageId: sendResult.messageId
      };
    } catch (error: any) {
      console.error('Auto-send failed:', error);

      // Handle failure - create pending draft for manual review
      const draft = await this.createPendingDraft(email, category);
      
      // Notify team of failure
      await this.notifyTeamOfFailure(email, draft, error);

      return {
        success: false,
        draft,
        error: error.message
      };
    }
  }

  /**
   * Send response via Gmail
   * @param email - Original email
   * @param draft - Draft response
   * @returns Send result with message ID
   */
  private async sendResponse(
    email: Email,
    draft: DraftResponse
  ): Promise<{ messageId: string; threadId: string }> {
    const result = await this.gmailService.sendEmail(email.userId, {
      to: email.fromAddress,
      subject: draft.subject,
      body: draft.body,
      threadId: email.threadId,
      inReplyTo: email.id,
      references: email.id
    });

    return {
      messageId: result.messageId,
      threadId: result.threadId
    };
  }

  /**
   * Create pending draft for manual review
   * @param email - Email
   * @param category - Category
   * @returns Created draft
   */
  private async createPendingDraft(
    email: Email,
    category: EmailCategory
  ): Promise<DraftResponse> {
    const result = await this.responseGenerator.generateDraft(email, category);
    return result.draft;
  }

  /**
   * Log auto-sent response
   * @param draft - Draft that was sent
   * @param messageId - Gmail message ID
   */
  private async logAutoSend(draft: DraftResponse, messageId: string): Promise<void> {
    console.log(`Auto-sent response: Draft ${draft.id}, Message ${messageId}`);
    
    // Update email status
    await this.emailRepository.update(draft.emailId, {
      status: 'sent'
    });
  }

  /**
   * Notify team of auto-send failure
   * @param email - Original email
   * @param draft - Draft that failed
   * @param error - Error that occurred
   */
  private async notifyTeamOfFailure(
    email: Email,
    draft: DraftResponse,
    error: Error
  ): Promise<void> {
    console.error('Auto-send failure notification:', {
      emailId: email.id,
      draftId: draft.id,
      error: error.message,
      timestamp: new Date().toISOString()
    });

    // In production, this would send notifications via email, Slack, etc.
    // For now, we just log the failure
  }

  /**
   * Get approval rate for category
   * @param userId - User ID
   * @param category - Email category
   * @returns Approval rate (0-1)
   */
  private async getApprovalRateForCategory(
    userId: string,
    category: EmailCategoryType
  ): Promise<number> {
    // Get emails in this category for this user
    const emails = await this.emailRepository.findByCategory(category, 100);
    const userEmails = emails.filter(e => e.userId === userId);

    if (userEmails.length === 0) {
      return 0;
    }

    // Get drafts for these emails
    let totalDrafts = 0;
    let approvedDrafts = 0;

    for (const email of userEmails) {
      const drafts = await this.draftRepository.findByEmailId(email.id);
      
      for (const draft of drafts) {
        totalDrafts++;
        
        if (draft.status === 'approved' || draft.status === 'sent' || draft.status === 'edited') {
          approvedDrafts++;
        }
      }
    }

    return totalDrafts > 0 ? approvedDrafts / totalDrafts : 0;
  }

  /**
   * Get sample size for category
   * @param userId - User ID
   * @param category - Email category
   * @returns Number of processed emails
   */
  private async getSampleSizeForCategory(
    userId: string,
    category: EmailCategoryType
  ): Promise<number> {
    const emails = await this.emailRepository.findByCategory(category, 100);
    const userEmails = emails.filter(e => e.userId === userId);

    let count = 0;
    for (const email of userEmails) {
      const drafts = await this.draftRepository.findByEmailId(email.id);
      if (drafts.length > 0) {
        count++;
      }
    }

    return count;
  }

  /**
   * Get auto-send statistics
   * @param userId - User ID
   * @returns Auto-send statistics
   */
  async getAutoSendStats(userId: string): Promise<{
    totalAutoSent: number;
    successRate: number;
    byCategory: Record<string, number>;
  }> {
    const autoSentDrafts = await this.draftRepository.findAutoSent(1000);
    const userDrafts = autoSentDrafts.filter(async (draft) => {
      const email = await this.emailRepository.findById(draft.emailId);
      return email?.userId === userId;
    });

    const totalAutoSent = userDrafts.length;
    const successful = userDrafts.filter(d => d.status === 'sent').length;
    const successRate = totalAutoSent > 0 ? successful / totalAutoSent : 0;

    // Count by category
    const byCategory: Record<string, number> = {};
    for (const draft of userDrafts) {
      const email = await this.emailRepository.findById(draft.emailId);
      if (email?.category) {
        byCategory[email.category] = (byCategory[email.category] || 0) + 1;
      }
    }

    return {
      totalAutoSent,
      successRate,
      byCategory
    };
  }
}
