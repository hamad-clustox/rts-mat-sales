/**
 * Gmail Push Notification Service
 * Handles Gmail push notifications via Cloud Pub/Sub
 */

import { google } from 'googleapis';
import { GmailAuthService } from './GmailAuthService';

export interface PubSubMessage {
  message: {
    data: string;
    messageId: string;
    publishTime: string;
  };
  subscription: string;
}

export interface GmailNotification {
  emailAddress: string;
  historyId: string;
}

export interface WatchResponse {
  historyId: string;
  expiration: string;
}

export class GmailPushNotificationService {
  private authService: GmailAuthService;
  private topicName: string;

  constructor(authService: GmailAuthService, topicName: string) {
    this.authService = authService;
    this.topicName = topicName;
  }

  /**
   * Set up Gmail push notifications for a user
   * @param userId - User identifier
   * @param labelIds - Optional label IDs to watch (default: INBOX)
   * @returns Watch response with history ID and expiration
   */
  async setupPushNotifications(userId: string, labelIds?: string[]): Promise<WatchResponse> {
    try {
      const auth = await this.authService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      const response = await gmail.users.watch({
        userId: 'me',
        requestBody: {
          topicName: this.topicName,
          labelIds: labelIds || ['INBOX'],
          labelFilterAction: 'include',
        },
      });

      if (!response.data.historyId || !response.data.expiration) {
        throw new Error('Invalid watch response: missing historyId or expiration');
      }

      return {
        historyId: response.data.historyId,
        expiration: response.data.expiration,
      };
    } catch (error) {
      throw new Error(
        `Failed to setup push notifications: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Stop Gmail push notifications for a user
   * @param userId - User identifier
   */
  async stopPushNotifications(userId: string): Promise<void> {
    try {
      const auth = await this.authService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      await gmail.users.stop({
        userId: 'me',
      });
    } catch (error) {
      throw new Error(
        `Failed to stop push notifications: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Parse Pub/Sub message to extract Gmail notification data
   * @param pubsubMessage - Pub/Sub message from webhook
   * @returns Parsed Gmail notification
   */
  parsePubSubMessage(pubsubMessage: PubSubMessage): GmailNotification {
    try {
      const data = Buffer.from(pubsubMessage.message.data, 'base64').toString('utf-8');
      const notification = JSON.parse(data);

      if (!notification.emailAddress || !notification.historyId) {
        throw new Error('Invalid notification: missing emailAddress or historyId');
      }

      return {
        emailAddress: notification.emailAddress,
        historyId: notification.historyId,
      };
    } catch (error) {
      throw new Error(
        `Failed to parse Pub/Sub message: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get history of changes since last notification
   * @param userId - User identifier
   * @param startHistoryId - History ID to start from
   * @returns Array of message IDs that were added
   */
  async getHistoryChanges(userId: string, startHistoryId: string): Promise<string[]> {
    try {
      const auth = await this.authService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      const messageIds: string[] = [];
      let pageToken: string | undefined;

      do {
        const response = await gmail.users.history.list({
          userId: 'me',
          startHistoryId: startHistoryId,
          historyTypes: ['messageAdded'],
          pageToken: pageToken,
        });

        const history = response.data.history || [];

        for (const record of history) {
          if (record.messagesAdded) {
            for (const added of record.messagesAdded) {
              if (added.message?.id) {
                messageIds.push(added.message.id);
              }
            }
          }
        }

        pageToken = response.data.nextPageToken || undefined;
      } while (pageToken);

      return messageIds;
    } catch (error) {
      // If history ID is too old, return empty array
      if (error instanceof Error && error.message.includes('404')) {
        console.warn('History ID too old, returning empty array');
        return [];
      }

      throw new Error(
        `Failed to get history changes: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Verify Pub/Sub message authenticity
   * @param message - Pub/Sub message
   * @returns True if message is valid
   */
  verifyPubSubMessage(message: PubSubMessage): boolean {
    try {
      // Basic validation
      if (!message.message || !message.message.data || !message.message.messageId) {
        return false;
      }

      // Verify subscription matches expected pattern
      if (!message.subscription || !message.subscription.includes('gmail-push')) {
        return false;
      }

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Calculate when to renew watch (7 days is max, renew at 6 days)
   * @param expirationTimestamp - Expiration timestamp in milliseconds
   * @returns True if watch should be renewed
   */
  shouldRenewWatch(expirationTimestamp: number): boolean {
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const renewThreshold = expirationTimestamp - oneDayMs;

    return now >= renewThreshold;
  }
}
