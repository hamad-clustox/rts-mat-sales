/**
 * Auto Email Fetch Service
 * Automatically fetches new emails at regular intervals
 */

import { EmailProcessorService } from './EmailProcessorService';
import { ResponseGeneratorService } from './ResponseGeneratorService';
import { EmailRepository } from '../models/repositories/EmailRepository';
import { DraftResponseRepository } from '../models/repositories/DraftResponseRepository';

export interface AutoFetchConfig {
  enabled: boolean;
  intervalMinutes: number;
  userId: string;
  query: string;
  maxResults: number;
}

export class AutoEmailFetchService {
  private emailProcessorService: EmailProcessorService;
  private responseGeneratorService: ResponseGeneratorService;
  private emailRepository: EmailRepository;
  private draftRepository: DraftResponseRepository;
  private intervalId: NodeJS.Timeout | null = null;
  private config: AutoFetchConfig;
  private isProcessing: boolean = false;

  constructor(
    emailProcessorService: EmailProcessorService,
    responseGeneratorService: ResponseGeneratorService,
    emailRepository: EmailRepository,
    draftRepository: DraftResponseRepository,
    config: AutoFetchConfig
  ) {
    this.emailProcessorService = emailProcessorService;
    this.responseGeneratorService = responseGeneratorService;
    this.emailRepository = emailRepository;
    this.draftRepository = draftRepository;
    this.config = config;
  }

  /**
   * Start automatic email fetching
   */
  start(): void {
    if (!this.config.enabled) {
      console.log('Auto email fetch is disabled');
      return;
    }

    if (this.intervalId) {
      console.log('Auto email fetch is already running');
      return;
    }

    console.log(`Starting auto email fetch every ${this.config.intervalMinutes} minutes`);
    
    // Run immediately on start
    this.fetchAndProcessEmails().catch(error => {
      console.error('Initial email fetch failed:', error);
    });

    // Then run at intervals
    const intervalMs = this.config.intervalMinutes * 60 * 1000;
    this.intervalId = setInterval(() => {
      this.fetchAndProcessEmails().catch(error => {
        console.error('Scheduled email fetch failed:', error);
      });
    }, intervalMs);
  }

  /**
   * Stop automatic email fetching
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('Auto email fetch stopped');
    }
  }

  /**
   * Check if auto fetch is running
   */
  isRunning(): boolean {
    return this.intervalId !== null;
  }

  /**
   * Get current configuration
   */
  getConfig(): AutoFetchConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<AutoFetchConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Restart if running
    if (this.intervalId) {
      this.stop();
      this.start();
    }
  }

  /**
   * Fetch and process emails
   */
  private async fetchAndProcessEmails(): Promise<void> {
    if (this.isProcessing) {
      console.log('Email fetch already in progress, skipping...');
      return;
    }

    try {
      this.isProcessing = true;
      const startTime = Date.now();
      
      console.log(`[Auto-Fetch] Checking for new emails for user: ${this.config.userId}`);

      // Fetch emails from Gmail
      const emails = await this.emailProcessorService.fetchNewEmails({
        userId: this.config.userId,
        query: this.config.query,
        maxResults: this.config.maxResults,
      });

      if (emails.length === 0) {
        console.log('[Auto-Fetch] No new emails found');
        return;
      }

      console.log(`[Auto-Fetch] Fetched ${emails.length} new emails`);

      // Process and generate drafts for each email
      let draftsGenerated = 0;
      for (const email of emails) {
        try {
          console.log(`[Auto-Fetch] Processing email ${email.id}...`);
          
          // Process the email (categorize it)
          const processingResult = await this.emailProcessorService.processEmail(email);
          console.log(`[Auto-Fetch] Email ${email.id} categorized as: ${processingResult.category.category} (confidence: ${processingResult.category.confidence})`);
          
          // Get the updated email from database
          const updatedEmail = await this.emailRepository.findById(email.id);
          
          if (!updatedEmail || !updatedEmail.category) {
            console.log(`[Auto-Fetch] Email ${email.id} has no category, skipping draft generation`);
            continue;
          }

          // Skip manual review emails
          if (updatedEmail.category === 'manual_review') {
            console.log(`[Auto-Fetch] Email ${email.id} requires manual review, skipping draft generation`);
            continue;
          }

          // Check if draft already exists
          const existingDrafts = await this.draftRepository.findByEmailId(updatedEmail.id);
          if (existingDrafts.length > 0) {
            console.log(`[Auto-Fetch] Draft already exists for email ${updatedEmail.id}`);
            continue;
          }

          // Generate draft response
          console.log(`[Auto-Fetch] Generating draft for email ${updatedEmail.id} (${updatedEmail.category})`);
          const result = await this.responseGeneratorService.generateDraft(
            updatedEmail,
            {
              category: updatedEmail.category,
              confidence: updatedEmail.categoryConfidence || 0.5,
              reasoning: '',
            }
          );

          draftsGenerated++;
          console.log(`[Auto-Fetch] Draft ${result.draft.id} generated for email ${updatedEmail.id}`);
        } catch (error) {
          console.error(`[Auto-Fetch] Failed to process email ${email.id}:`, error);
          // Continue with other emails
        }
      }

      const duration = Date.now() - startTime;
      console.log(`[Auto-Fetch] Completed: ${emails.length} emails fetched, ${draftsGenerated} drafts generated in ${duration}ms`);
    } catch (error) {
      console.error('[Auto-Fetch] Error during email fetch:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Manually trigger a fetch (useful for testing)
   */
  async triggerFetch(): Promise<{ emailsFetched: number; draftsGenerated: number }> {
    if (this.isProcessing) {
      throw new Error('Email fetch already in progress');
    }

    const beforeEmails = await this.emailRepository.findAll();
    const beforeDrafts = await this.draftRepository.findAll();

    await this.fetchAndProcessEmails();

    const afterEmails = await this.emailRepository.findAll();
    const afterDrafts = await this.draftRepository.findAll();

    return {
      emailsFetched: afterEmails.length - beforeEmails.length,
      draftsGenerated: afterDrafts.length - beforeDrafts.length,
    };
  }
}
