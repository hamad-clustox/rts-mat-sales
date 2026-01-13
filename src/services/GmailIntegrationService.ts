/**
 * Gmail Integration Service
 * Wrapper for Gmail API with rate limiting, retry logic, and error handling
 */

import { google, gmail_v1 } from 'googleapis';
import { GmailAuthService } from './GmailAuthService';
import { Email } from '../models/interfaces';

export interface GmailQuery {
  userId: string;
  query?: string;
  maxResults?: number;
  pageToken?: string;
  labelIds?: string[];
}

export interface EmailDraft {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string;
}

export interface FetchEmailsResult {
  emails: Email[];
  nextPageToken?: string;
  resultSizeEstimate: number;
}

export interface SendEmailResult {
  messageId: string;
  threadId: string;
  labelIds: string[];
}

export interface RateLimitConfig {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

export class GmailIntegrationService {
  private authService: GmailAuthService;
  private rateLimitConfig: RateLimitConfig;

  constructor(authService: GmailAuthService, rateLimitConfig?: Partial<RateLimitConfig>) {
    this.authService = authService;
    this.rateLimitConfig = {
      maxRetries: rateLimitConfig?.maxRetries || 5,
      initialDelayMs: rateLimitConfig?.initialDelayMs || 1000,
      maxDelayMs: rateLimitConfig?.maxDelayMs || 32000,
      backoffMultiplier: rateLimitConfig?.backoffMultiplier || 2,
    };
  }

  /**
   * Fetch emails from Gmail with query support
   * @param query - Gmail query parameters
   * @returns Fetched emails and pagination info
   */
  async fetchEmails(query: GmailQuery): Promise<FetchEmailsResult> {
    return this.executeWithRetry(async () => {
      const auth = await this.authService.getAuthenticatedClient(query.userId);
      const gmail = google.gmail({ version: 'v1', auth });

      // List messages
      const listResponse = await gmail.users.messages.list({
        userId: 'me',
        q: query.query,
        maxResults: query.maxResults || 100,
        pageToken: query.pageToken,
        labelIds: query.labelIds,
      });

      const messages = listResponse.data.messages || [];
      const emails: Email[] = [];

      // Fetch full message details for each message
      for (const message of messages) {
        if (!message.id) continue;

        try {
          const fullMessage = await gmail.users.messages.get({
            userId: 'me',
            id: message.id,
            format: 'full',
          });

          const email = this.parseGmailMessage(fullMessage.data, query.userId);
          if (email) {
            emails.push(email);
          }
        } catch (error) {
          console.error(`Failed to fetch message ${message.id}:`, error);
          // Continue with other messages
        }
      }

      return {
        emails,
        nextPageToken: listResponse.data.nextPageToken || undefined,
        resultSizeEstimate: listResponse.data.resultSizeEstimate || 0,
      };
    });
  }

  /**
   * Send email via Gmail API
   * @param userId - User identifier
   * @param draft - Email draft to send
   * @returns Sent message information
   */
  async sendEmail(userId: string, draft: EmailDraft): Promise<SendEmailResult> {
    return this.executeWithRetry(async () => {
      const auth = await this.authService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      // Create RFC 2822 formatted email
      const email = this.createEmailMessage(draft);

      // Encode email in base64url format
      const encodedEmail = Buffer.from(email)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      // Only include threadId if it's a valid Gmail thread ID (not demo/seed data)
      // Gmail thread IDs are typically 16-character hexadecimal strings
      const isValidThreadId = draft.threadId && 
        draft.threadId.length === 16 && 
        /^[0-9a-f]+$/i.test(draft.threadId);

      // Send email
      const response = await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: encodedEmail,
          ...(isValidThreadId && { threadId: draft.threadId }),
        },
      });

      if (!response.data.id || !response.data.threadId) {
        throw new Error('Failed to send email: missing message ID or thread ID');
      }

      return {
        messageId: response.data.id,
        threadId: response.data.threadId,
        labelIds: response.data.labelIds || [],
      };
    });
  }

  /**
   * Apply labels to a Gmail message
   * @param userId - User identifier
   * @param messageId - Gmail message ID
   * @param labelsToAdd - Labels to add
   * @param labelsToRemove - Labels to remove
   */
  async modifyLabels(
    userId: string,
    messageId: string,
    labelsToAdd: string[] = [],
    labelsToRemove: string[] = []
  ): Promise<void> {
    return this.executeWithRetry(async () => {
      const auth = await this.authService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      await gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          addLabelIds: labelsToAdd,
          removeLabelIds: labelsToRemove,
        },
      });
    });
  }

  /**
   * Get or create a Gmail label
   * @param userId - User identifier
   * @param labelName - Label name
   * @returns Label ID
   */
  async getOrCreateLabel(userId: string, labelName: string): Promise<string> {
    return this.executeWithRetry(async () => {
      const auth = await this.authService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      // List existing labels
      const labelsResponse = await gmail.users.labels.list({ userId: 'me' });
      const existingLabel = labelsResponse.data.labels?.find(
        label => label.name?.toLowerCase() === labelName.toLowerCase()
      );

      if (existingLabel?.id) {
        return existingLabel.id;
      }

      // Create new label
      const createResponse = await gmail.users.labels.create({
        userId: 'me',
        requestBody: {
          name: labelName,
          labelListVisibility: 'labelShow',
          messageListVisibility: 'show',
        },
      });

      if (!createResponse.data.id) {
        throw new Error(`Failed to create label: ${labelName}`);
      }

      return createResponse.data.id;
    });
  }

  /**
   * Get email thread history
   * @param userId - User identifier
   * @param threadId - Gmail thread ID
   * @returns Array of emails in the thread
   */
  async getThreadHistory(userId: string, threadId: string): Promise<Email[]> {
    return this.executeWithRetry(async () => {
      const auth = await this.authService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      const threadResponse = await gmail.users.threads.get({
        userId: 'me',
        id: threadId,
        format: 'full',
      });

      const messages = threadResponse.data.messages || [];
      const emails: Email[] = [];

      for (const message of messages) {
        const email = this.parseGmailMessage(message, userId);
        if (email) {
          emails.push(email);
        }
      }

      return emails.sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime());
    });
  }

  /**
   * Parse Gmail message into Email interface
   * @param message - Gmail message object
   * @param userId - User identifier
   * @returns Parsed Email object or null
   */
  private parseGmailMessage(message: gmail_v1.Schema$Message, userId: string): Email | null {
    try {
      if (!message.id || !message.threadId) {
        return null;
      }

      const headers = message.payload?.headers || [];
      const getHeader = (name: string): string => {
        const header = headers.find(h => h.name?.toLowerCase() === name.toLowerCase());
        return header?.value || '';
      };

      // Extract email body
      let body = '';
      if (message.payload?.body?.data) {
        body = Buffer.from(message.payload.body.data, 'base64').toString('utf-8');
      } else if (message.payload?.parts) {
        // Handle multipart messages
        body = this.extractBodyFromParts(message.payload.parts);
      }

      // Parse received date
      const internalDate = message.internalDate ? parseInt(message.internalDate) : Date.now();
      const receivedAt = new Date(internalDate);

      return {
        id: message.id,
        threadId: message.threadId,
        userId: userId,
        fromAddress: getHeader('From'),
        toAddress: getHeader('To'),
        subject: getHeader('Subject'),
        body: body,
        receivedAt: receivedAt,
        status: 'received',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    } catch (error) {
      console.error('Failed to parse Gmail message:', error);
      return null;
    }
  }

  /**
   * Extract body text from multipart message
   * @param parts - Message parts
   * @returns Extracted body text
   */
  private extractBodyFromParts(parts: gmail_v1.Schema$MessagePart[]): string {
    let body = '';

    for (const part of parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        body += Buffer.from(part.body.data, 'base64').toString('utf-8');
      } else if (part.mimeType === 'text/html' && part.body?.data && !body) {
        // Use HTML as fallback if no plain text
        body = Buffer.from(part.body.data, 'base64').toString('utf-8');
      } else if (part.parts) {
        // Recursively extract from nested parts
        body += this.extractBodyFromParts(part.parts);
      }
    }

    return body;
  }

  /**
   * Create RFC 2822 formatted email message
   * @param draft - Email draft
   * @returns Formatted email string
   */
  private createEmailMessage(draft: EmailDraft): string {
    const lines: string[] = [];

    lines.push(`To: ${draft.to}`);
    lines.push(`Subject: ${draft.subject}`);
    lines.push('Content-Type: text/plain; charset=utf-8');
    lines.push('MIME-Version: 1.0');

    if (draft.inReplyTo) {
      lines.push(`In-Reply-To: ${draft.inReplyTo}`);
    }

    if (draft.references) {
      lines.push(`References: ${draft.references}`);
    }

    lines.push('');
    lines.push(draft.body);

    return lines.join('\r\n');
  }

  /**
   * Execute function with exponential backoff retry logic
   * @param fn - Function to execute
   * @returns Function result
   */
  private async executeWithRetry<T>(fn: () => Promise<T>): Promise<T> {
    let lastError: Error | null = null;
    let delay = this.rateLimitConfig.initialDelayMs;

    for (let attempt = 0; attempt <= this.rateLimitConfig.maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error: any) {
        lastError = error;

        // Check if error is retryable
        if (!this.isRetryableError(error)) {
          throw error;
        }

        // Check if we should re-authenticate
        if (this.authService.handleAuthError(error)) {
          throw new Error('Authentication failed. User needs to re-authenticate.');
        }

        // Don't retry if this was the last attempt
        if (attempt === this.rateLimitConfig.maxRetries) {
          break;
        }

        // Wait before retrying
        console.warn(`Retry attempt ${attempt + 1}/${this.rateLimitConfig.maxRetries} after ${delay}ms`);
        await this.sleep(delay);

        // Exponential backoff
        delay = Math.min(
          delay * this.rateLimitConfig.backoffMultiplier,
          this.rateLimitConfig.maxDelayMs
        );
      }
    }

    throw new Error(
      `Gmail API request failed after ${this.rateLimitConfig.maxRetries} retries: ${
        lastError?.message || 'Unknown error'
      }`
    );
  }

  /**
   * Check if error is retryable
   * @param error - Error object
   * @returns True if error is retryable
   */
  private isRetryableError(error: any): boolean {
    // Rate limit errors (429)
    if (error.code === 429 || error.status === 429) {
      return true;
    }

    // Network errors
    if (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT' || error.code === 'ENOTFOUND') {
      return true;
    }

    // Server errors (5xx)
    if (error.code >= 500 && error.code < 600) {
      return true;
    }

    // Specific Gmail API errors
    const retryableMessages = ['rateLimitExceeded', 'userRateLimitExceeded', 'backendError'];
    if (error.message) {
      const message = error.message.toLowerCase();
      return retryableMessages.some(msg => message.includes(msg.toLowerCase()));
    }

    return false;
  }

  /**
   * Sleep for specified milliseconds
   * @param ms - Milliseconds to sleep
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
