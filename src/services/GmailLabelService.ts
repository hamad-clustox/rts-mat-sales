/**
 * Gmail Label Service
 * Manages Gmail labels for email categorization
 */

import { GmailIntegrationService } from './GmailIntegrationService';
import { EmailCategoryType } from '../models/interfaces';

export interface LabelMapping {
  category: EmailCategoryType;
  labelName: string;
  labelId?: string;
}

/**
 * GmailLabelService
 * Handles label creation and application for categorized emails
 */
export class GmailLabelService {
  private gmailService: GmailIntegrationService;
  private labelCache: Map<string, Map<EmailCategoryType, string>>; // userId -> category -> labelId

  constructor(gmailService: GmailIntegrationService) {
    this.gmailService = gmailService;
    this.labelCache = new Map();
  }

  /**
   * Get label mappings for categories
   * @returns Array of label mappings
   */
  private getCategoryLabelMappings(): LabelMapping[] {
    return [
      { category: 'event_inquiry', labelName: 'RTS/Event Inquiry' },
      { category: 'booking_confirmation', labelName: 'RTS/Booking Confirmation' },
      { category: 'technical_question', labelName: 'RTS/Technical Question' },
      { category: 'participant_query', labelName: 'RTS/Participant Query' },
      { category: 'vendor_communication', labelName: 'RTS/Vendor Communication' },
      { category: 'manual_review', labelName: 'RTS/Manual Review' },
    ];
  }

  /**
   * Initialize labels for a user
   * Creates all category labels if they don't exist
   * @param userId - User identifier
   */
  async initializeLabels(userId: string): Promise<void> {
    try {
      const mappings = this.getCategoryLabelMappings();
      const userCache = new Map<EmailCategoryType, string>();

      for (const mapping of mappings) {
        try {
          const labelId = await this.gmailService.getOrCreateLabel(userId, mapping.labelName);
          userCache.set(mapping.category, labelId);
          console.log(`Initialized label "${mapping.labelName}" (${labelId}) for user ${userId}`);
        } catch (error) {
          console.error(`Failed to initialize label ${mapping.labelName}:`, error);
        }
      }

      this.labelCache.set(userId, userCache);
    } catch (error) {
      console.error(`Failed to initialize labels for user ${userId}:`, error);
      throw new Error(`Label initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Apply category label to an email
   * @param userId - User identifier
   * @param messageId - Gmail message ID
   * @param category - Email category
   */
  async applyCategoryLabel(
    userId: string,
    messageId: string,
    category: EmailCategoryType
  ): Promise<void> {
    try {
      // Get label ID from cache or fetch it
      let labelId = this.labelCache.get(userId)?.get(category);

      if (!labelId) {
        // Initialize labels if not cached
        await this.initializeLabels(userId);
        labelId = this.labelCache.get(userId)?.get(category);

        if (!labelId) {
          throw new Error(`Failed to get label ID for category ${category}`);
        }
      }

      // Apply label to message
      await this.gmailService.modifyLabels(userId, messageId, [labelId], []);

      console.log(`Applied label ${category} to message ${messageId}`);
    } catch (error) {
      console.error(`Failed to apply label to message ${messageId}:`, error);
      throw new Error(`Label application failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Apply multiple labels to an email
   * @param userId - User identifier
   * @param messageId - Gmail message ID
   * @param categories - Array of email categories
   */
  async applyMultipleLabels(
    userId: string,
    messageId: string,
    categories: EmailCategoryType[]
  ): Promise<void> {
    try {
      // Ensure labels are initialized
      if (!this.labelCache.has(userId)) {
        await this.initializeLabels(userId);
      }

      const userCache = this.labelCache.get(userId);
      if (!userCache) {
        throw new Error(`Failed to get label cache for user ${userId}`);
      }

      // Get label IDs for all categories
      const labelIds: string[] = [];
      for (const category of categories) {
        const labelId = userCache.get(category);
        if (labelId) {
          labelIds.push(labelId);
        }
      }

      if (labelIds.length === 0) {
        throw new Error('No valid label IDs found');
      }

      // Apply all labels at once
      await this.gmailService.modifyLabels(userId, messageId, labelIds, []);

      console.log(`Applied ${labelIds.length} labels to message ${messageId}`);
    } catch (error) {
      console.error(`Failed to apply multiple labels to message ${messageId}:`, error);
      throw new Error(`Multiple label application failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Remove category label from an email
   * @param userId - User identifier
   * @param messageId - Gmail message ID
   * @param category - Email category
   */
  async removeCategoryLabel(
    userId: string,
    messageId: string,
    category: EmailCategoryType
  ): Promise<void> {
    try {
      const labelId = this.labelCache.get(userId)?.get(category);

      if (!labelId) {
        console.warn(`Label ID not found for category ${category}, skipping removal`);
        return;
      }

      // Remove label from message
      await this.gmailService.modifyLabels(userId, messageId, [], [labelId]);

      console.log(`Removed label ${category} from message ${messageId}`);
    } catch (error) {
      console.error(`Failed to remove label from message ${messageId}:`, error);
      throw new Error(`Label removal failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get label ID for a category
   * @param userId - User identifier
   * @param category - Email category
   * @returns Label ID or undefined
   */
  getLabelId(userId: string, category: EmailCategoryType): string | undefined {
    return this.labelCache.get(userId)?.get(category);
  }

  /**
   * Clear label cache for a user
   * @param userId - User identifier
   */
  clearCache(userId?: string): void {
    if (userId) {
      this.labelCache.delete(userId);
    } else {
      this.labelCache.clear();
    }
  }

  /**
   * Get all cached labels for a user
   * @param userId - User identifier
   * @returns Map of category to label ID
   */
  getCachedLabels(userId: string): Map<EmailCategoryType, string> | undefined {
    return this.labelCache.get(userId);
  }
}
