/**
 * Draft Controller
 * Handles approval workflow endpoints for draft responses
 */

import { Request, Response } from 'express';
import { DraftResponseRepository } from '../models/repositories/DraftResponseRepository';
import { EmailRepository } from '../models/repositories/EmailRepository';
import { FeedbackHistoryRepository } from '../models/repositories/FeedbackHistoryRepository';
import { GmailIntegrationService } from '../services/GmailIntegrationService';
import { GmailAuthService } from '../services/GmailAuthService';
import { UserPreferencesRepository } from '../models/repositories/UserPreferencesRepository';
import { DraftStatus, EmailCategoryType } from '../models/interfaces';

export interface DraftFilters {
  category?: EmailCategoryType;
  confidenceMin?: number;
  dateFrom?: string;
  dateTo?: string;
  status?: DraftStatus;
}

export interface BulkApproveRequest {
  draftIds: string[];
  userId: string;
}

export interface BulkApproveResult {
  successful: string[];
  failed: Array<{ draftId: string; error: string }>;
}

export class DraftController {
  private draftRepo: DraftResponseRepository;
  private emailRepo: EmailRepository;
  private feedbackRepo: FeedbackHistoryRepository;
  private gmailService: GmailIntegrationService;

  constructor() {
    this.draftRepo = new DraftResponseRepository();
    this.emailRepo = new EmailRepository();
    this.feedbackRepo = new FeedbackHistoryRepository();
    
    const userPreferencesRepo = new UserPreferencesRepository();
    const authService = new GmailAuthService(userPreferencesRepo);
    this.gmailService = new GmailIntegrationService(authService);
  }

  /**
   * Get pending drafts with optional filters
   * GET /api/drafts
   */
  getDrafts = async (req: Request, res: Response): Promise<void> => {
    try {
      const filters: DraftFilters = {
        category: req.query.category as EmailCategoryType | undefined,
        confidenceMin: req.query.confidenceMin ? parseFloat(req.query.confidenceMin as string) : undefined,
        dateFrom: req.query.dateFrom as string | undefined,
        dateTo: req.query.dateTo as string | undefined,
        status: req.query.status as DraftStatus | undefined,
      };

      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;

      // Fetch drafts with filters
      const drafts = await this.fetchDraftsWithFilters(filters, limit, offset);

      // Enrich drafts with email information
      const enrichedDrafts = await Promise.all(
        drafts.map(async (draft) => {
          const email = await this.emailRepo.findById(draft.emailId);
          return {
            ...draft,
            email: email ? {
              id: email.id,
              fromAddress: email.fromAddress,
              subject: email.subject,
              body: email.body,
              receivedAt: email.receivedAt,
              category: email.category,
            } : null,
          };
        })
      );

      res.status(200).json({
        drafts: enrichedDrafts,
        total: enrichedDrafts.length,
        limit,
        offset,
      });
    } catch (error) {
      console.error('Error fetching drafts:', error);
      res.status(500).json({
        error: {
          code: 'FETCH_DRAFTS_FAILED',
          message: error instanceof Error ? error.message : 'Failed to fetch drafts',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Approve and send a draft
   * POST /api/drafts/:id/approve
   */
  approveDraft = async (req: Request, res: Response): Promise<void> => {
    try {
      const draftId = req.params.id;
      const userId = req.body.userId as string;

      if (!userId) {
        res.status(400).json({
          error: {
            code: 'MISSING_USER_ID',
            message: 'userId is required in request body',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Fetch draft
      const draft = await this.draftRepo.findById(draftId);
      if (!draft) {
        res.status(404).json({
          error: {
            code: 'DRAFT_NOT_FOUND',
            message: `Draft with ID ${draftId} not found`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Check if draft is already processed
      if (draft.status !== 'pending_review') {
        res.status(400).json({
          error: {
            code: 'DRAFT_ALREADY_PROCESSED',
            message: `Draft has already been ${draft.status}`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Fetch original email
      const email = await this.emailRepo.findById(draft.emailId);
      if (!email) {
        res.status(404).json({
          error: {
            code: 'EMAIL_NOT_FOUND',
            message: `Email with ID ${draft.emailId} not found`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Send email via Gmail API
      const sendResult = await this.gmailService.sendEmail(email.userId, {
        to: email.fromAddress,
        subject: draft.subject,
        body: draft.body,
        threadId: email.threadId,
      });

      // Update draft status
      const reviewedAt = new Date();
      await this.draftRepo.update(draftId, {
        status: 'approved',
        reviewedBy: userId,
        reviewedAt,
        sentMessageId: sendResult.messageId,
      });

      // Record feedback
      await this.feedbackRepo.create({
        draftId,
        action: 'approved',
        originalResponse: draft.body,
        reviewedBy: userId,
        reviewedAt,
      });

      // Update email status
      await this.emailRepo.update(draft.emailId, {
        status: 'sent',
      });

      res.status(200).json({
        success: true,
        message: 'Draft approved and sent successfully',
        draftId,
        messageId: sendResult.messageId,
        threadId: sendResult.threadId,
      });
    } catch (error) {
      console.error('Error approving draft:', error);
      res.status(500).json({
        error: {
          code: 'APPROVE_DRAFT_FAILED',
          message: error instanceof Error ? error.message : 'Failed to approve draft',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Edit and send a draft
   * PUT /api/drafts/:id/edit
   */
  editDraft = async (req: Request, res: Response): Promise<void> => {
    try {
      const draftId = req.params.id;
      const userId = req.body.userId as string;
      const editedBody = req.body.body as string;

      if (!userId) {
        res.status(400).json({
          error: {
            code: 'MISSING_USER_ID',
            message: 'userId is required in request body',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      if (!editedBody) {
        res.status(400).json({
          error: {
            code: 'MISSING_BODY',
            message: 'body is required in request body',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Fetch draft
      const draft = await this.draftRepo.findById(draftId);
      if (!draft) {
        res.status(404).json({
          error: {
            code: 'DRAFT_NOT_FOUND',
            message: `Draft with ID ${draftId} not found`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Check if draft is already processed
      if (draft.status !== 'pending_review') {
        res.status(400).json({
          error: {
            code: 'DRAFT_ALREADY_PROCESSED',
            message: `Draft has already been ${draft.status}`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Fetch original email
      const email = await this.emailRepo.findById(draft.emailId);
      if (!email) {
        res.status(404).json({
          error: {
            code: 'EMAIL_NOT_FOUND',
            message: `Email with ID ${draft.emailId} not found`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Calculate edit distance
      const editDistance = this.calculateEditDistance(draft.body, editedBody);

      // Send edited email via Gmail API
      const sendResult = await this.gmailService.sendEmail(email.userId, {
        to: email.fromAddress,
        subject: draft.subject,
        body: editedBody,
        threadId: email.threadId,
      });

      // Update draft status
      const reviewedAt = new Date();
      await this.draftRepo.update(draftId, {
        status: 'edited',
        reviewedBy: userId,
        reviewedAt,
        finalBody: editedBody,
        sentMessageId: sendResult.messageId,
      });

      // Record feedback with edit distance
      await this.feedbackRepo.create({
        draftId,
        action: 'edited',
        originalResponse: draft.body,
        finalResponse: editedBody,
        editDistance,
        reviewedBy: userId,
        reviewedAt,
      });

      // Update email status
      await this.emailRepo.update(draft.emailId, {
        status: 'sent',
      });

      res.status(200).json({
        success: true,
        message: 'Draft edited and sent successfully',
        draftId,
        messageId: sendResult.messageId,
        threadId: sendResult.threadId,
        editDistance,
      });
    } catch (error) {
      console.error('Error editing draft:', error);
      res.status(500).json({
        error: {
          code: 'EDIT_DRAFT_FAILED',
          message: error instanceof Error ? error.message : 'Failed to edit draft',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Reject a draft with reason
   * POST /api/drafts/:id/reject
   */
  rejectDraft = async (req: Request, res: Response): Promise<void> => {
    try {
      const draftId = req.params.id;
      const userId = req.body.userId as string;
      const rejectionReason = req.body.reason as string;

      if (!userId) {
        res.status(400).json({
          error: {
            code: 'MISSING_USER_ID',
            message: 'userId is required in request body',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      if (!rejectionReason) {
        res.status(400).json({
          error: {
            code: 'MISSING_REASON',
            message: 'reason is required in request body',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Fetch draft
      const draft = await this.draftRepo.findById(draftId);
      if (!draft) {
        res.status(404).json({
          error: {
            code: 'DRAFT_NOT_FOUND',
            message: `Draft with ID ${draftId} not found`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Check if draft is already processed
      if (draft.status !== 'pending_review') {
        res.status(400).json({
          error: {
            code: 'DRAFT_ALREADY_PROCESSED',
            message: `Draft has already been ${draft.status}`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Update draft status
      const reviewedAt = new Date();
      await this.draftRepo.update(draftId, {
        status: 'rejected',
        reviewedBy: userId,
        reviewedAt,
      });

      // Record feedback with rejection reason
      await this.feedbackRepo.create({
        draftId,
        action: 'rejected',
        originalResponse: draft.body,
        rejectionReason,
        reviewedBy: userId,
        reviewedAt,
      });

      // Update email status to require manual review
      await this.emailRepo.update(draft.emailId, {
        status: 'manual_review',
      });

      res.status(200).json({
        success: true,
        message: 'Draft rejected successfully',
        draftId,
      });
    } catch (error) {
      console.error('Error rejecting draft:', error);
      res.status(500).json({
        error: {
          code: 'REJECT_DRAFT_FAILED',
          message: error instanceof Error ? error.message : 'Failed to reject draft',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Bulk approve multiple drafts
   * POST /api/drafts/bulk-approve
   */
  bulkApproveDrafts = async (req: Request, res: Response): Promise<void> => {
    try {
      const { draftIds, userId } = req.body as BulkApproveRequest;

      if (!userId) {
        res.status(400).json({
          error: {
            code: 'MISSING_USER_ID',
            message: 'userId is required in request body',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      if (!draftIds || !Array.isArray(draftIds) || draftIds.length === 0) {
        res.status(400).json({
          error: {
            code: 'INVALID_DRAFT_IDS',
            message: 'draftIds must be a non-empty array',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      const result: BulkApproveResult = {
        successful: [],
        failed: [],
      };

      // Process each draft
      for (const draftId of draftIds) {
        try {
          await this.approveSingleDraft(draftId, userId);
          result.successful.push(draftId);
        } catch (error) {
          result.failed.push({
            draftId,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      res.status(200).json({
        success: true,
        message: `Bulk approval completed: ${result.successful.length} succeeded, ${result.failed.length} failed`,
        result,
      });
    } catch (error) {
      console.error('Error in bulk approve:', error);
      res.status(500).json({
        error: {
          code: 'BULK_APPROVE_FAILED',
          message: error instanceof Error ? error.message : 'Failed to bulk approve drafts',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Helper method to approve a single draft (used by bulk approve)
   */
  private async approveSingleDraft(draftId: string, userId: string): Promise<void> {
    // Fetch draft
    const draft = await this.draftRepo.findById(draftId);
    if (!draft) {
      throw new Error(`Draft with ID ${draftId} not found`);
    }

    // Check if draft is already processed
    if (draft.status !== 'pending_review') {
      throw new Error(`Draft has already been ${draft.status}`);
    }

    // Fetch original email
    const email = await this.emailRepo.findById(draft.emailId);
    if (!email) {
      throw new Error(`Email with ID ${draft.emailId} not found`);
    }

    // Send email via Gmail API
    const sendResult = await this.gmailService.sendEmail(email.userId, {
      to: email.fromAddress,
      subject: draft.subject,
      body: draft.body,
      threadId: email.threadId,
    });

    // Update draft status
    const reviewedAt = new Date();
    await this.draftRepo.update(draftId, {
      status: 'approved',
      reviewedBy: userId,
      reviewedAt,
      sentMessageId: sendResult.messageId,
    });

    // Record feedback
    await this.feedbackRepo.create({
      draftId,
      action: 'approved',
      originalResponse: draft.body,
      reviewedBy: userId,
      reviewedAt,
    });

    // Update email status
    await this.emailRepo.update(draft.emailId, {
      status: 'sent',
    });
  }

  /**
   * Fetch drafts with filters
   */
  private async fetchDraftsWithFilters(
    filters: DraftFilters,
    limit: number,
    offset: number
  ): Promise<any[]> {
    // Default to pending_review if no status specified
    const status = filters.status || 'pending_review';

    return this.draftRepo.findWithFilters(
      {
        status,
        confidenceMin: filters.confidenceMin,
        dateFrom: filters.dateFrom ? new Date(filters.dateFrom) : undefined,
        dateTo: filters.dateTo ? new Date(filters.dateTo) : undefined,
        category: filters.category,
      },
      limit,
      offset
    );
  }

  /**
   * Calculate Levenshtein edit distance between two strings
   */
  private calculateEditDistance(str1: string, str2: string): number {
    const len1 = str1.length;
    const len2 = str2.length;
    const matrix: number[][] = [];

    // Initialize matrix
    for (let i = 0; i <= len1; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= len2; j++) {
      matrix[0][j] = j;
    }

    // Fill matrix
    for (let i = 1; i <= len1; i++) {
      for (let j = 1; j <= len2; j++) {
        if (str1[i - 1] === str2[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }

    return matrix[len1][len2];
  }
}
