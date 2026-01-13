import { BaseRepository } from './BaseRepository';
import {
  Email,
  CreateEmailData,
  UpdateEmailData,
  EmailStatus,
  EmailCategoryType
} from '../interfaces';

/**
 * Repository for Email entity
 * Handles all database operations related to emails
 */
export class EmailRepository extends BaseRepository<Email> {
  constructor() {
    super('emails');
  }

  /**
   * Override findById to use proper mapping
   */
  async findById(id: string): Promise<Email | null> {
    const result = await this.query<any>(
      `SELECT * FROM ${this.tableName} WHERE id = $1`,
      [id]
    );
    return result.rows[0] ? this.mapToEmail(result.rows[0]) : null;
  }

  /**
   * Create a new email record
   */
  async create(data: CreateEmailData): Promise<Email> {
    const result = await this.query<Email>(
      `INSERT INTO ${this.tableName} 
       (id, thread_id, user_id, from_address, to_address, subject, body, received_at, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        data.id,
        data.threadId,
        data.userId,
        data.fromAddress,
        data.toAddress,
        data.subject,
        data.body,
        data.receivedAt,
        data.status
      ]
    );
    return this.mapToEmail(result.rows[0]);
  }

  /**
   * Update an email record
   */
  async update(id: string, data: UpdateEmailData): Promise<Email | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.processedAt !== undefined) {
      updates.push(`processed_at = $${paramCount++}`);
      values.push(data.processedAt);
    }
    if (data.category !== undefined) {
      updates.push(`category = $${paramCount++}`);
      values.push(data.category);
    }
    if (data.categoryConfidence !== undefined) {
      updates.push(`category_confidence = $${paramCount++}`);
      values.push(data.categoryConfidence);
    }
    if (data.status !== undefined) {
      updates.push(`status = $${paramCount++}`);
      values.push(data.status);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    const result = await this.query<Email>(
      `UPDATE ${this.tableName} 
       SET ${updates.join(', ')}
       WHERE id = $${paramCount}
       RETURNING *`,
      values
    );

    return result.rows[0] ? this.mapToEmail(result.rows[0]) : null;
  }

  /**
   * Find emails by user ID
   */
  async findByUserId(userId: string, limit = 50, offset = 0): Promise<Email[]> {
    const result = await this.query<Email>(
      `SELECT * FROM ${this.tableName}
       WHERE user_id = $1
       ORDER BY received_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    return result.rows.map(row => this.mapToEmail(row));
  }

  /**
   * Find emails by status
   */
  async findByStatus(status: EmailStatus, limit = 50): Promise<Email[]> {
    const result = await this.query<Email>(
      `SELECT * FROM ${this.tableName}
       WHERE status = $1
       ORDER BY received_at DESC
       LIMIT $2`,
      [status, limit]
    );
    return result.rows.map(row => this.mapToEmail(row));
  }

  /**
   * Find emails by category
   */
  async findByCategory(category: EmailCategoryType, limit = 50): Promise<Email[]> {
    const result = await this.query<Email>(
      `SELECT * FROM ${this.tableName}
       WHERE category = $1
       ORDER BY received_at DESC
       LIMIT $2`,
      [category, limit]
    );
    return result.rows.map(row => this.mapToEmail(row));
  }

  /**
   * Find emails by thread ID
   */
  async findByThreadId(threadId: string): Promise<Email[]> {
    const result = await this.query<Email>(
      `SELECT * FROM ${this.tableName}
       WHERE thread_id = $1
       ORDER BY received_at ASC`,
      [threadId]
    );
    return result.rows.map(row => this.mapToEmail(row));
  }

  /**
   * Find unprocessed emails
   */
  async findUnprocessed(limit = 50): Promise<Email[]> {
    const result = await this.query<Email>(
      `SELECT * FROM ${this.tableName}
       WHERE processed_at IS NULL
       ORDER BY received_at ASC
       LIMIT $1`,
      [limit]
    );
    return result.rows.map(row => this.mapToEmail(row));
  }

  /**
   * Get email statistics by category
   */
  async getStatsByCategory(): Promise<Array<{ category: string; count: number }>> {
    const result = await this.query<{ category: string; count: string }>(
      `SELECT category, COUNT(*) as count
       FROM ${this.tableName}
       WHERE category IS NOT NULL
       GROUP BY category
       ORDER BY count DESC`
    );
    return result.rows.map(row => ({
      category: row.category,
      count: parseInt(row.count, 10)
    }));
  }

  /**
   * Map database row to Email interface
   */
  private mapToEmail(row: any): Email {
    return {
      id: row.id,
      threadId: row.thread_id,
      userId: row.user_id,
      fromAddress: row.from_address,
      toAddress: row.to_address,
      subject: row.subject,
      body: row.body,
      receivedAt: row.received_at,
      processedAt: row.processed_at,
      category: row.category,
      categoryConfidence: row.category_confidence ? parseFloat(row.category_confidence) : undefined,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
