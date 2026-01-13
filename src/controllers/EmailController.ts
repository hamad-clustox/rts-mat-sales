/**
 * Email Controller
 * Handles email fetching and processing operations
 */

import { Request, Response } from 'express';
import { EmailProcessorService } from '../services/EmailProcessorService';
import { ResponseGeneratorService } from '../services/ResponseGeneratorService';
import { GmailIntegrationService } from '../services/GmailIntegrationService';
import { EmailCategorizationService } from '../services/EmailCategorizationService';
import { GmailLabelService } from '../services/GmailLabelService';
import { GmailAuthService } from '../services/GmailAuthService';
import { UserPreferencesRepository } from '../models/repositories/UserPreferencesRepository';
import { EmailRepository } from '../models/repositories/EmailRepository';
import { DraftResponseRepository } from '../models/repositories/DraftResponseRepository';
import { ResponseTemplateRepository } from '../models/repositories/ResponseTemplateRepository';

export class EmailController {
  private emailProcessorService: EmailProcessorService;
  private responseGeneratorService: ResponseGeneratorService;
  private emailRepository: EmailRepository;
  private draftRepository: DraftResponseRepository;
  private authService: GmailAuthService;

  constructor() {
    // Initialize repositories
    const userPreferencesRepo = new UserPreferencesRepository();
    this.emailRepository = new EmailRepository();
    this.draftRepository = new DraftResponseRepository();
    const templateRepository = new ResponseTemplateRepository();

    // Initialize services
    this.authService = new GmailAuthService(userPreferencesRepo);
    const gmailService = new GmailIntegrationService(this.authService);
    const categorizationService = new EmailCategorizationService();
    const labelService = new GmailLabelService(gmailService);

    this.emailProcessorService = new EmailProcessorService(
      gmailService,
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
   * Fetch new emails from Gmail and process them
   * POST /api/emails/fetch
   */
  fetchEmails = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.body.userId as string;
      const query = req.body.query as string | undefined;
      const maxResults = req.body.maxResults as number | undefined;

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

      console.log(`Fetching emails for user: ${userId}`);

      // Check if user is authenticated before attempting to fetch
      const isAuthenticated = await this.authService.isAuthenticated(userId);
      if (!isAuthenticated) {
        const baseUrl = req.protocol + '://' + req.get('host');
        const authUrl = `${baseUrl}/auth/login?userId=${encodeURIComponent(userId)}`;
        
        res.status(401).json({
          error: {
            code: 'AUTHENTICATION_REQUIRED',
            message: `User ${userId} is not authenticated. Please authenticate with Gmail to fetch emails.`,
            retryable: false,
            timestamp: new Date(),
            authUrl: authUrl,
            instructions: 'Visit the authUrl to complete Gmail OAuth authentication, or use GET /auth/login?userId=' + encodeURIComponent(userId),
          },
        });
        return;
      }

      // Fetch emails from Gmail
      const emails = await this.emailProcessorService.fetchNewEmails({
        userId,
        query: query || 'in:inbox is:unread',
        maxResults: maxResults || 10,
      });

      console.log(`Fetched ${emails.length} new emails`);

      if (emails.length === 0) {
        res.status(200).json({
          success: true,
          message: 'No new emails found',
          emailsFetched: 0,
          draftsGenerated: 0,
          emails: [],
          drafts: [],
        });
        return;
      }

      // Check queue stats
      const queueStats = await this.emailProcessorService.getQueueStats();
      console.log('Queue stats:', queueStats);

      // Process and generate drafts for each email
      const draftsGenerated = [];
      for (const email of emails) {
        try {
          console.log(`Processing email ${email.id}...`);
          
          // Process the email directly (categorize it)
          const processingResult = await this.emailProcessorService.processEmail(email);
          console.log(`Email ${email.id} categorized as: ${processingResult.category.category} (confidence: ${processingResult.category.confidence})`);
          
          // Get the updated email from database
          const updatedEmail = await this.emailRepository.findById(email.id);
          
          if (!updatedEmail) {
            console.log(`Email ${email.id} not found after processing`);
            continue;
          }

          console.log(`Email ${email.id} status: ${updatedEmail.status}, category: ${updatedEmail.category || 'none'}`);
          
          if (!updatedEmail.category) {
            console.log(`Email ${email.id} has no category, skipping draft generation`);
            continue;
          }

          // Skip manual review emails
          if (updatedEmail.category === 'manual_review') {
            console.log(`Email ${email.id} requires manual review, skipping draft generation`);
            continue;
          }

          // Check if draft already exists
          const existingDrafts = await this.draftRepository.findByEmailId(updatedEmail.id);
          if (existingDrafts.length > 0) {
            console.log(`Draft already exists for email ${updatedEmail.id}`);
            continue;
          }

          // Generate draft response
          console.log(`Generating draft for email ${updatedEmail.id} (${updatedEmail.category})`);
          const result = await this.responseGeneratorService.generateDraft(
            updatedEmail,
            {
              category: updatedEmail.category,
              confidence: updatedEmail.categoryConfidence || 0.5,
              reasoning: '',
            }
          );

          draftsGenerated.push({
            emailId: updatedEmail.id,
            draftId: result.draft.id,
            category: updatedEmail.category,
          });

          console.log(`Draft ${result.draft.id} generated for email ${updatedEmail.id}`);
        } catch (error) {
          console.error(`Failed to generate draft for email ${email.id}:`, error);
          // Continue with other emails
        }
      }

      res.status(200).json({
        success: true,
        message: `Fetched ${emails.length} emails and generated ${draftsGenerated.length} drafts`,
        emailsFetched: emails.length,
        draftsGenerated: draftsGenerated.length,
        emails: emails.map(e => ({
          id: e.id,
          subject: e.subject,
          from: e.fromAddress,
          receivedAt: e.receivedAt,
        })),
        drafts: draftsGenerated,
      });
    } catch (error) {
      console.error('Error fetching emails:', error);
      
      // Check if this is an authentication error
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch emails';
      const isAuthError = errorMessage.includes('No tokens found') || 
                         errorMessage.includes('needs to authenticate') ||
                         errorMessage.includes('Token has been expired') ||
                         errorMessage.includes('invalid_grant') ||
                         errorMessage.includes('invalid_token');
      
      if (isAuthError) {
        const userId = req.body.userId as string;
        const baseUrl = req.protocol + '://' + req.get('host');
        const authUrl = userId ? `${baseUrl}/auth/login?userId=${encodeURIComponent(userId)}` : `${baseUrl}/auth/login`;
        
        res.status(401).json({
          error: {
            code: 'AUTHENTICATION_REQUIRED',
            message: errorMessage,
            retryable: false,
            timestamp: new Date(),
            authUrl: authUrl,
            instructions: 'Please authenticate with Gmail by visiting the authUrl, or use GET /auth/login?userId=' + (userId ? encodeURIComponent(userId) : 'your-email@example.com'),
          },
        });
        return;
      }
      
      res.status(500).json({
        error: {
          code: 'FETCH_EMAILS_FAILED',
          message: errorMessage,
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Get processing queue statistics
   * GET /api/emails/queue-stats
   */
  getQueueStats = async (_req: Request, res: Response): Promise<void> => {
    try {
      const stats = await this.emailProcessorService.getQueueStats();
      
      res.status(200).json({
        success: true,
        stats,
      });
    } catch (error) {
      console.error('Error getting queue stats:', error);
      res.status(500).json({
        error: {
          code: 'QUEUE_STATS_FAILED',
          message: error instanceof Error ? error.message : 'Failed to get queue stats',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

}
