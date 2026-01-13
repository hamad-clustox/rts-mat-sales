import { BaseRepository } from './BaseRepository';
import {
  UserPreferences,
  EmailCategoryType,
  NotificationSettings,
  GmailTokens
} from '../interfaces';

/**
 * Repository for UserPreferences entity
 * Handles all database operations related to user preferences
 */
export class UserPreferencesRepository extends BaseRepository<UserPreferences> {
  constructor() {
    super('user_preferences');
  }

  /**
   * Create new user preferences
   */
  async create(userId: string): Promise<UserPreferences> {
    const result = await this.query<UserPreferences>(
      `INSERT INTO ${this.tableName}
       (user_id, auto_send_categories, notification_settings, gmail_tokens)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [userId, JSON.stringify([]), null, null]
    );
    return this.mapToUserPreferences(result.rows[0]);
  }

  /**
   * Find user preferences by user ID
   */
  async findByUserId(userId: string): Promise<UserPreferences | null> {
    const result = await this.query<UserPreferences>(
      `SELECT * FROM ${this.tableName} WHERE user_id = $1`,
      [userId]
    );
    return result.rows[0] ? this.mapToUserPreferences(result.rows[0]) : null;
  }

  /**
   * Find or create user preferences
   */
  async findOrCreate(userId: string): Promise<UserPreferences> {
    let preferences = await this.findByUserId(userId);
    if (!preferences) {
      preferences = await this.create(userId);
    }
    return preferences;
  }

  /**
   * Update auto-send categories
   */
  async updateAutoSendCategories(
    userId: string,
    categories: EmailCategoryType[]
  ): Promise<UserPreferences | null> {
    const result = await this.query<UserPreferences>(
      `UPDATE ${this.tableName}
       SET auto_send_categories = $1
       WHERE user_id = $2
       RETURNING *`,
      [JSON.stringify(categories), userId]
    );
    return result.rows[0] ? this.mapToUserPreferences(result.rows[0]) : null;
  }

  /**
   * Add category to auto-send list
   */
  async addAutoSendCategory(
    userId: string,
    category: EmailCategoryType
  ): Promise<UserPreferences | null> {
    const result = await this.query<UserPreferences>(
      `UPDATE ${this.tableName}
       SET auto_send_categories = (
         SELECT jsonb_agg(DISTINCT value)
         FROM jsonb_array_elements_text(
           COALESCE(auto_send_categories, '[]'::jsonb) || $1::jsonb
         )
       )
       WHERE user_id = $2
       RETURNING *`,
      [JSON.stringify([category]), userId]
    );
    return result.rows[0] ? this.mapToUserPreferences(result.rows[0]) : null;
  }

  /**
   * Remove category from auto-send list
   */
  async removeAutoSendCategory(
    userId: string,
    category: EmailCategoryType
  ): Promise<UserPreferences | null> {
    const result = await this.query<UserPreferences>(
      `UPDATE ${this.tableName}
       SET auto_send_categories = (
         SELECT jsonb_agg(value)
         FROM jsonb_array_elements_text(auto_send_categories)
         WHERE value != $1
       )
       WHERE user_id = $2
       RETURNING *`,
      [category, userId]
    );
    return result.rows[0] ? this.mapToUserPreferences(result.rows[0]) : null;
  }

  /**
   * Update notification settings
   */
  async updateNotificationSettings(
    userId: string,
    settings: NotificationSettings
  ): Promise<UserPreferences | null> {
    const result = await this.query<UserPreferences>(
      `UPDATE ${this.tableName}
       SET notification_settings = $1
       WHERE user_id = $2
       RETURNING *`,
      [JSON.stringify(settings), userId]
    );
    return result.rows[0] ? this.mapToUserPreferences(result.rows[0]) : null;
  }

  /**
   * Update Gmail tokens
   */
  async updateGmailTokens(
    userId: string,
    tokens: GmailTokens
  ): Promise<UserPreferences | null> {
    const result = await this.query<UserPreferences>(
      `UPDATE ${this.tableName}
       SET gmail_tokens = $1
       WHERE user_id = $2
       RETURNING *`,
      [JSON.stringify(tokens), userId]
    );
    return result.rows[0] ? this.mapToUserPreferences(result.rows[0]) : null;
  }

  /**
   * Get Gmail tokens for user
   */
  async getGmailTokens(userId: string): Promise<GmailTokens | null> {
    const result = await this.query<{ gmail_tokens: any }>(
      `SELECT gmail_tokens FROM ${this.tableName} WHERE user_id = $1`,
      [userId]
    );
    return result.rows[0]?.gmail_tokens || null;
  }

  /**
   * Check if category is auto-send enabled for user
   */
  async isAutoSendEnabled(userId: string, category: EmailCategoryType): Promise<boolean> {
    const result = await this.query<{ is_enabled: boolean }>(
      `SELECT EXISTS(
         SELECT 1 FROM ${this.tableName}
         WHERE user_id = $1
         AND auto_send_categories @> $2::jsonb
       ) as is_enabled`,
      [userId, JSON.stringify([category])]
    );
    return result.rows[0]?.is_enabled || false;
  }

  /**
   * Get all users with auto-send enabled for a category
   */
  async findUsersWithAutoSend(category: EmailCategoryType): Promise<string[]> {
    const result = await this.query<{ user_id: string }>(
      `SELECT user_id FROM ${this.tableName}
       WHERE auto_send_categories @> $1::jsonb`,
      [JSON.stringify([category])]
    );
    return result.rows.map(row => row.user_id);
  }

  /**
   * Delete user preferences
   */
  async deleteByUserId(userId: string): Promise<boolean> {
    const result = await this.query(
      `DELETE FROM ${this.tableName} WHERE user_id = $1`,
      [userId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Map database row to UserPreferences interface
   */
  private mapToUserPreferences(row: any): UserPreferences {
    return {
      userId: row.user_id,
      autoSendCategories: row.auto_send_categories || [],
      notificationSettings: row.notification_settings || undefined,
      gmailTokens: row.gmail_tokens || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
