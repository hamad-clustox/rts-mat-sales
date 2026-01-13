/**
 * Email Processor Service
 * Handles email fetching, parsing, categorization, and processing queue
 */

import Queue from 'bull';
import { GmailIntegrationService } from './GmailIntegrationService';
import { EmailCategorizationService } from './EmailCategorizationService';
import { GmailLabelService } from './GmailLabelService';
import { EmailRepository } from '../models/repositories/EmailRepository';
import {
  Email,
  EmailCategory,
  ProcessingResult,
  ProcessingAction,
  CreateEmailData
} from '../models/interfaces';
import { config } from '../config/env';

export interface EmailProcessorConfig {
  redisHost: string;
  redisPort: number;
  redisPassword?: string;
  maxConcurrentJobs: number;
  jobTimeout: number;
}

export interface ProcessEmailJob {
  emailId: string;
  userId: string;
}

export interface FetchEmailsOptions {
  userId: string;
  query?: string;
  maxResults?: number;
  labelIds?: string[];
}

/**
 * EmailProcessor Service
 * Manages email fetching, parsing, and processing queue
 */
export interface ProcessingMetrics {
  emailId: string;
  processingTimeMs: number;
  categorizationTimeMs: number;
  labelingTimeMs: number;
  category: string;
  confidence: number;
}

export class EmailProcessorService {
  private gmailService: GmailIntegrationService;
  private categorizationService: EmailCategorizationService;
  private labelService: GmailLabelService;
  private emailRepository: EmailRepository;
  private processingQueue: Queue.Queue<ProcessEmailJob>;
  private config: EmailProcessorConfig;
  private processingMetrics: ProcessingMetrics[];

  constructor(
    gmailService: GmailIntegrationService,
    categorizationService: EmailCategorizationService,
    labelService: GmailLabelService,
    emailRepository: EmailRepository,
    processorConfig?: Partial<EmailProcessorConfig>
  ) {
    this.gmailService = gmailService;
    this.categorizationService = categorizationService;
    this.labelService = labelService;
    this.emailRepository = emailRepository;
    this.processingMetrics = [];
    
    this.config = {
      redisHost: processorConfig?.redisHost || config.redis.host,
      redisPort: processorConfig?.redisPort || config.redis.port,
      redisPassword: processorConfig?.redisPassword || config.redis.password,
      maxConcurrentJobs: processorConfig?.maxConcurrentJobs || 5,
      jobTimeout: processorConfig?.jobTimeout || 60000, // 60 seconds
    };

    // Initialize Bull queue
    this.processingQueue = new Queue<ProcessEmailJob>('email-processing', {
      redis: {
        host: this.config.redisHost,
        port: this.config.redisPort,
        password: this.config.redisPassword,
      },
    });

    this.setupQueueProcessors();
  }

  /**
   * Fetch new emails from Gmail and store in database
   * @param options - Fetch options
   * @returns Array of fetched emails
   */
  async fetchNewEmails(options: FetchEmailsOptions): Promise<Email[]> {
    try {
      const result = await this.gmailService.fetchEmails({
        userId: options.userId,
        query: options.query,
        maxResults: options.maxResults || 100,
        labelIds: options.labelIds,
      });

      const storedEmails: Email[] = [];

      for (const email of result.emails) {
        try {
          // Check if email already exists
          const existing = await this.emailRepository.findById(email.id);
          
          if (!existing) {
            // Store new email in database
            const emailData: CreateEmailData = {
              id: email.id,
              threadId: email.threadId,
              userId: email.userId,
              fromAddress: email.fromAddress,
              toAddress: email.toAddress,
              subject: email.subject,
              body: email.body,
              receivedAt: email.receivedAt,
              status: 'received',
            };

            const storedEmail = await this.emailRepository.create(emailData);
            storedEmails.push(storedEmail);

            // Queue email for processing
            await this.queueEmailForProcessing(storedEmail.id, options.userId);
          }
        } catch (error) {
          console.error(`Failed to store email ${email.id}:`, error);
          // Continue with other emails
        }
      }

      return storedEmails;
    } catch (error) {
      console.error('Failed to fetch emails:', error);
      throw new Error(`Email fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Process a single email (categorize and determine action)
   * @param email - Email to process
   * @returns Processing result
   */
  async processEmail(email: Email): Promise<ProcessingResult> {
    const startTime = Date.now();
    let categorizationTime = 0;
    let labelingTime = 0;

    try {
      // Update status to processing
      await this.emailRepository.update(email.id, { status: 'processing' });

      // Categorize email using LLM
      const categorizationStart = Date.now();
      const category = await this.categorizationService.categorizeEmail(email);
      categorizationTime = Date.now() - categorizationStart;

      console.log(`Email ${email.id} categorized as ${category.category} with confidence ${(category.confidence * 100).toFixed(1)}%`);

      // Apply Gmail label based on category
      const labelingStart = Date.now();
      try {
        await this.labelService.applyCategoryLabel(email.userId, email.id, category.category);
      } catch (labelError) {
        console.error(`Failed to apply label to email ${email.id}:`, labelError);
        // Continue processing even if labeling fails
      }
      labelingTime = Date.now() - labelingStart;

      // Determine action based on category and confidence
      const action = this.determineAction(category);

      // Update email with category and status
      await this.emailRepository.update(email.id, {
        category: category.category,
        categoryConfidence: category.confidence,
        status: 'categorized',
        processedAt: new Date(),
      });

      // Track processing metrics
      const totalTime = Date.now() - startTime;
      this.trackProcessingMetrics({
        emailId: email.id,
        processingTimeMs: totalTime,
        categorizationTimeMs: categorizationTime,
        labelingTimeMs: labelingTime,
        category: category.category,
        confidence: category.confidence,
      });

      return {
        email,
        category,
        action,
        queuedForResponse: action === 'generate_draft' || action === 'auto_send',
      };
    } catch (error) {
      console.error(`Failed to process email ${email.id}:`, error);
      
      // Mark email as failed
      await this.emailRepository.update(email.id, { status: 'failed' });
      
      throw new Error(`Email processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get email thread history
   * @param userId - User identifier
   * @param threadId - Thread identifier
   * @returns Array of emails in thread
   */
  async getThreadHistory(userId: string, threadId: string): Promise<Email[]> {
    try {
      // First check database
      const dbEmails = await this.emailRepository.findByThreadId(threadId);
      
      if (dbEmails.length > 0) {
        return dbEmails;
      }

      // If not in database, fetch from Gmail
      const gmailEmails = await this.gmailService.getThreadHistory(userId, threadId);
      
      // Store in database
      for (const email of gmailEmails) {
        try {
          const existing = await this.emailRepository.findById(email.id);
          if (!existing) {
            const emailData: CreateEmailData = {
              id: email.id,
              threadId: email.threadId,
              userId: email.userId,
              fromAddress: email.fromAddress,
              toAddress: email.toAddress,
              subject: email.subject,
              body: email.body,
              receivedAt: email.receivedAt,
              status: 'received',
            };
            await this.emailRepository.create(emailData);
          }
        } catch (error) {
          console.error(`Failed to store thread email ${email.id}:`, error);
        }
      }

      return gmailEmails;
    } catch (error) {
      console.error(`Failed to get thread history for ${threadId}:`, error);
      throw new Error(`Thread history fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Queue email for processing
   * @param emailId - Email identifier
   * @param userId - User identifier
   */
  async queueEmailForProcessing(emailId: string, userId: string): Promise<void> {
    try {
      await this.processingQueue.add(
        { emailId, userId },
        {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
          timeout: this.config.jobTimeout,
        }
      );
    } catch (error) {
      console.error(`Failed to queue email ${emailId}:`, error);
      throw new Error(`Queue operation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get queue statistics
   * @returns Queue statistics
   */
  async getQueueStats(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    const [waiting, active, completed, failed] = await Promise.all([
      this.processingQueue.getWaitingCount(),
      this.processingQueue.getActiveCount(),
      this.processingQueue.getCompletedCount(),
      this.processingQueue.getFailedCount(),
    ]);

    return { waiting, active, completed, failed };
  }

  /**
   * Setup queue processors
   * @private
   */
  private setupQueueProcessors(): void {
    this.processingQueue.process(this.config.maxConcurrentJobs, async (job) => {
      const { emailId } = job.data;

      try {
        // Fetch email from database
        const email = await this.emailRepository.findById(emailId);
        
        if (!email) {
          throw new Error(`Email ${emailId} not found in database`);
        }

        // Process email
        const result = await this.processEmail(email);

        return result;
      } catch (error) {
        console.error(`Queue job failed for email ${emailId}:`, error);
        throw error;
      }
    });

    // Setup event handlers
    this.processingQueue.on('completed', (job) => {
      console.log(`Email ${job.data.emailId} processed successfully`);
    });

    this.processingQueue.on('failed', (job, err) => {
      console.error(`Email ${job?.data?.emailId} processing failed:`, err);
    });

    this.processingQueue.on('error', (error) => {
      console.error('Queue error:', error);
    });
  }

  /**
   * Determine action based on category and confidence
   * @param category - Email category
   * @returns Processing action
   * @private
   */
  private determineAction(category: EmailCategory): ProcessingAction {
    // If confidence is below threshold, require manual review
    if (category.confidence < config.app.categorizationThreshold) {
      return 'manual_review';
    }

    // If category is manual_review, flag for manual review
    if (category.category === 'manual_review') {
      return 'manual_review';
    }

    // Default to generating draft (auto-send logic will be implemented later)
    return 'generate_draft';
  }

  /**
   * Track processing metrics
   * @param metrics - Processing metrics
   * @private
   */
  private trackProcessingMetrics(metrics: ProcessingMetrics): void {
    this.processingMetrics.push(metrics);

    // Keep only last 1000 metrics to prevent memory issues
    if (this.processingMetrics.length > 1000) {
      this.processingMetrics = this.processingMetrics.slice(-1000);
    }

    console.log(`Processing metrics - Total: ${metrics.processingTimeMs}ms, Categorization: ${metrics.categorizationTimeMs}ms, Labeling: ${metrics.labelingTimeMs}ms`);
  }

  /**
   * Get processing metrics
   * @param limit - Maximum number of metrics to return
   * @returns Array of processing metrics
   */
  getProcessingMetrics(limit?: number): ProcessingMetrics[] {
    if (limit) {
      return this.processingMetrics.slice(-limit);
    }
    return [...this.processingMetrics];
  }

  /**
   * Get average processing metrics
   * @returns Average metrics
   */
  getAverageMetrics(): {
    avgProcessingTimeMs: number;
    avgCategorizationTimeMs: number;
    avgLabelingTimeMs: number;
    avgConfidence: number;
    totalProcessed: number;
  } {
    if (this.processingMetrics.length === 0) {
      return {
        avgProcessingTimeMs: 0,
        avgCategorizationTimeMs: 0,
        avgLabelingTimeMs: 0,
        avgConfidence: 0,
        totalProcessed: 0,
      };
    }

    const totals = this.processingMetrics.reduce(
      (acc, metric) => ({
        processingTime: acc.processingTime + metric.processingTimeMs,
        categorizationTime: acc.categorizationTime + metric.categorizationTimeMs,
        labelingTime: acc.labelingTime + metric.labelingTimeMs,
        confidence: acc.confidence + metric.confidence,
      }),
      { processingTime: 0, categorizationTime: 0, labelingTime: 0, confidence: 0 }
    );

    const count = this.processingMetrics.length;

    return {
      avgProcessingTimeMs: totals.processingTime / count,
      avgCategorizationTimeMs: totals.categorizationTime / count,
      avgLabelingTimeMs: totals.labelingTime / count,
      avgConfidence: totals.confidence / count,
      totalProcessed: count,
    };
  }

  /**
   * Clear processing metrics
   */
  clearMetrics(): void {
    this.processingMetrics = [];
  }

  /**
   * Close queue and cleanup resources
   */
  async close(): Promise<void> {
    await this.processingQueue.close();
  }
}
