/**
 * Webhook Controller
 * Handles incoming Gmail push notifications from Cloud Pub/Sub
 */

import { Request, Response } from 'express';
import { GmailPushNotificationService, PubSubMessage } from '../services/GmailPushNotificationService';
import { GmailIntegrationService } from '../services/GmailIntegrationService';
import { EmailProcessorService } from '../services/EmailProcessorService';
import { ResponseGeneratorService } from '../services/ResponseGeneratorService';
import { EmailCategorizationService } from '../services/EmailCategorizationService';
import { GmailLabelService } from '../services/GmailLabelService';
import { GmailAuthService } from '../services/GmailAuthService';
import { EmailRepository } from '../models/repositories/EmailRepository';
import { DraftResponseRepository } from '../models/repositories/DraftResponseRepository';
import { ResponseTemplateRepository } from '../models/repositories/ResponseTemplateRepository';
import { UserPreferencesRepository } from '../models/repositories/UserPreferencesRepository';

export class WebhookController {
  private pushNotificationService: GmailPushNotificationService;
  private gmailService: GmailIntegrationService;
  private emailRepository: EmailRepository;
  private draftRepository: DraftResponseRepository;
  private userPreferencesRepo: UserPreferencesRepository;
  private emailProcessorService: EmailProcessorService;
  private responseGeneratorService: ResponseGeneratorService;

  constructor(topicName: string) {
    this.userPreferencesRepo = new UserPreferencesRepository();
    this.emailRepository = new EmailRepository();
    this.draftRepository = new DraftResponseRepository();
    const templateRepository = new ResponseTemplateRepository();
    
    const authService = new GmailAuthService(this.userPreferencesRepo);
    this.gmailService = new GmailIntegrationService(authService);
    this.pushNotificationService = new GmailPushNotificationService(authService, topicName);
    
    // Initialize email processing services
    const categorizationService = new EmailCategorizationService();
    const labelService = new GmailLabelService(this.gmailService);
    
    this.emailProcessorService = new EmailProcessorService(
      this.gmailService,
      categorizationService,
      labelService,
      this.emailRepository
    );
    
    this.responseGeneratorService = new ResponseGeneratorService(
      this.emailRepository,
      this.draftRepository,
      templateRepository
    );
  }

  /**
   * Handle Gmail push notification webhook
   * POST /webhook/gmail
   */
  handleGmailNotification = async (req: Request, res: Response): Promise<void> => {
    try {
      const pubsubMessage: PubSubMessage = req.body;

      // Verify message authenticity
      if (!this.pushNotificationService.verifyPubSubMessage(pubsubMessage)) {
        res.status(400).json({
          error: {
            code: 'INVALID_MESSAGE',
            message: 'Invalid Pub/Sub message format',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Parse notification
      const notification = this.pushNotificationService.parsePubSubMessage(pubsubMessage);

      // Acknowledge receipt immediately (Pub/Sub expects quick response)
      res.status(200).json({ success: true });

      // Process notification asynchronously
      this.processNotification(notification.emailAddress, notification.historyId).catch(error => {
        console.error('Failed to process notification:', error);
      });
    } catch (error) {
      console.error('Webhook error:', error);
      
      // Still return 200 to prevent Pub/Sub retries for invalid messages
      res.status(200).json({
        error: {
          code: 'PROCESSING_ERROR',
          message: error instanceof Error ? error.message : 'Failed to process notification',
          retryable: false,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Process Gmail notification asynchronously
   * @param emailAddress - User's email address
   * @param historyId - Current history ID
   */
  private async processNotification(emailAddress: string, historyId: string): Promise<void> {
    try {
      // Find user by email address
      const userId = await this.findUserIdByEmail(emailAddress);
      if (!userId) {
        console.warn(`No user found for email address: ${emailAddress}`);
        return;
      }

      // Get last processed history ID for this user
      const lastHistoryId = await this.getLastHistoryId(userId);

      if (!lastHistoryId) {
        console.log(`No previous history ID for user ${userId}, fetching recent emails`);
        await this.fetchRecentEmails(userId);
        await this.saveHistoryId(userId, historyId);
        return;
      }

      // Get changes since last history ID
      const messageIds = await this.pushNotificationService.getHistoryChanges(userId, lastHistoryId);

      if (messageIds.length === 0) {
        console.log(`No new messages for user ${userId}`);
        await this.saveHistoryId(userId, historyId);
        return;
      }

      console.log(`Processing ${messageIds.length} new messages for user ${userId}`);

      // Fetch and store new emails
      for (const messageId of messageIds) {
        try {
          await this.fetchAndStoreEmail(userId, messageId);
        } catch (error) {
          console.error(`Failed to fetch message ${messageId}:`, error);
          // Continue with other messages
        }
      }

      // Update last history ID
      await this.saveHistoryId(userId, historyId);

      console.log(`Successfully processed notification for user ${userId}`);
    } catch (error) {
      console.error('Error processing notification:', error);
      throw error;
    }
  }

  /**
   * Fetch and store a single email, then process and generate draft
   * @param userId - User identifier
   * @param messageId - Gmail message ID
   */
  private async fetchAndStoreEmail(userId: string, messageId: string): Promise<void> {
    try {
      // Fetch email using Gmail API
      const result = await this.gmailService.fetchEmails({
        userId,
        query: `rfc822msgid:${messageId}`,
        maxResults: 1,
      });

      if (result.emails.length === 0) {
        console.warn(`[Pub/Sub] Email ${messageId} not found`);
        return;
      }

      const email = result.emails[0];

      // Check if email already exists
      const existing = await this.emailRepository.findById(email.id);
      if (existing) {
        console.log(`[Pub/Sub] Email ${email.id} already exists, skipping`);
        return;
      }

      // Store email in database
      const storedEmail = await this.emailRepository.create({
        id: email.id,
        threadId: email.threadId,
        userId: email.userId,
        fromAddress: email.fromAddress,
        toAddress: email.toAddress,
        subject: email.subject,
        body: email.body,
        receivedAt: email.receivedAt,
        status: 'received',
      });

      console.log(`[Pub/Sub] Stored email ${email.id} for user ${userId}`);

      // Process email (categorize it)
      console.log(`[Pub/Sub] Processing email ${email.id}...`);
      const processingResult = await this.emailProcessorService.processEmail(storedEmail);
      console.log(`[Pub/Sub] Email ${email.id} categorized as: ${processingResult.category.category} (confidence: ${processingResult.category.confidence})`);

      // Get the updated email from database
      const updatedEmail = await this.emailRepository.findById(email.id);
      
      if (!updatedEmail || !updatedEmail.category) {
        console.log(`[Pub/Sub] Email ${email.id} has no category, skipping draft generation`);
        return;
      }

      // Skip manual review emails
      if (updatedEmail.category === 'manual_review') {
        console.log(`[Pub/Sub] Email ${email.id} requires manual review, skipping draft generation`);
        return;
      }

      // Check if draft already exists
      const existingDrafts = await this.draftRepository.findByEmailId(updatedEmail.id);
      if (existingDrafts.length > 0) {
        console.log(`[Pub/Sub] Draft already exists for email ${updatedEmail.id}`);
        return;
      }

      // Generate draft response
      console.log(`[Pub/Sub] Generating draft for email ${updatedEmail.id} (${updatedEmail.category})`);
      const draftResult = await this.responseGeneratorService.generateDraft(
        updatedEmail,
        {
          category: updatedEmail.category,
          confidence: updatedEmail.categoryConfidence || 0.5,
          reasoning: '',
        }
      );

      console.log(`[Pub/Sub] Draft ${draftResult.draft.id} generated for email ${updatedEmail.id}`);
    } catch (error) {
      console.error(`[Pub/Sub] Failed to process email ${messageId}:`, error);
      throw error;
    }
  }

  /**
   * Fetch recent emails for initial setup and process them
   * @param userId - User identifier
   */
  private async fetchRecentEmails(userId: string): Promise<void> {
    console.log(`[Pub/Sub] Fetching recent emails for initial setup...`);
    const result = await this.gmailService.fetchEmails({
      userId,
      query: 'in:inbox is:unread',
      maxResults: 10,
    });

    console.log(`[Pub/Sub] Found ${result.emails.length} recent unread emails`);

    for (const email of result.emails) {
      try {
        const existing = await this.emailRepository.findById(email.id);
        if (!existing) {
          // Store email
          const storedEmail = await this.emailRepository.create({
            id: email.id,
            threadId: email.threadId,
            userId: email.userId,
            fromAddress: email.fromAddress,
            toAddress: email.toAddress,
            subject: email.subject,
            body: email.body,
            receivedAt: email.receivedAt,
            status: 'received',
          });

          // Process and generate draft
          try {
            await this.emailProcessorService.processEmail(storedEmail);
            const updatedEmail = await this.emailRepository.findById(email.id);
            
            if (updatedEmail && updatedEmail.category && updatedEmail.category !== 'manual_review') {
              const existingDrafts = await this.draftRepository.findByEmailId(updatedEmail.id);
              if (existingDrafts.length === 0) {
                await this.responseGeneratorService.generateDraft(
                  updatedEmail,
                  {
                    category: updatedEmail.category,
                    confidence: updatedEmail.categoryConfidence || 0.5,
                    reasoning: '',
                  }
                );
                console.log(`[Pub/Sub] Processed and generated draft for email ${email.id}`);
              }
            }
          } catch (error) {
            console.error(`[Pub/Sub] Failed to process email ${email.id}:`, error);
          }
        }
      } catch (error) {
        console.error(`[Pub/Sub] Failed to store email ${email.id}:`, error);
      }
    }
  }

  /**
   * Find user ID by email address
   * @param emailAddress - Email address
   * @returns User ID or null
   */
  private async findUserIdByEmail(emailAddress: string): Promise<string | null> {
    // In a real application, this would query a users table
    // For POC, we'll use a simple mapping or the email address itself as userId
    // This is a placeholder implementation
    return emailAddress;
  }

  /**
   * Get last processed history ID for user
   * @param userId - User identifier
   * @returns Last history ID or null
   */
  private async getLastHistoryId(userId: string): Promise<string | null> {
    try {
      const preferences = await this.userPreferencesRepo.findByUserId(userId);
      // Store history ID in notification settings for now
      return (preferences?.notificationSettings as any)?.lastHistoryId || null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Save last processed history ID for user
   * @param userId - User identifier
   * @param historyId - History ID to save
   */
  private async saveHistoryId(userId: string, historyId: string): Promise<void> {
    try {
      const preferences = await this.userPreferencesRepo.findByUserId(userId);
      const notificationSettings = preferences?.notificationSettings || {};

      await this.userPreferencesRepo.updateNotificationSettings(userId, {
        ...notificationSettings,
        lastHistoryId: historyId,
      } as any);
    } catch (error) {
      console.error('Failed to save history ID:', error);
    }
  }

  /**
   * Setup push notifications for a user
   * POST /webhook/setup
   */
  setupNotifications = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.body.userId as string;
      const labelIds = req.body.labelIds as string[] | undefined;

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

      const result = await this.pushNotificationService.setupPushNotifications(userId, labelIds);

      // Save initial history ID
      await this.saveHistoryId(userId, result.historyId);

      res.status(200).json({
        success: true,
        historyId: result.historyId,
        expiration: result.expiration,
      });
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'SETUP_FAILED',
          message: error instanceof Error ? error.message : 'Failed to setup notifications',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Stop push notifications for a user
   * POST /webhook/stop
   */
  stopNotifications = async (req: Request, res: Response): Promise<void> => {
    try {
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

      await this.pushNotificationService.stopPushNotifications(userId);

      res.status(200).json({
        success: true,
        message: 'Push notifications stopped',
      });
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'STOP_FAILED',
          message: error instanceof Error ? error.message : 'Failed to stop notifications',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };
}
