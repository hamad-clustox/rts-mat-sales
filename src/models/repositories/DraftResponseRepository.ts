import { BaseRepository } from './BaseRepository';
import {
  DraftResponse,
  CreateDraftResponseData,
  UpdateDraftResponseData,
  DraftStatus
} from '../interfaces';

/**
 * Repository for DraftResponse entity
 * Handles all database operations related to draft responses
 */
export class DraftResponseRepository extends BaseRepository<DraftResponse> {
  constructor() {
    super('draft_responses');
  }

  /**
   * Override findById to use proper mapping
   */
  async findById(id: string): Promise<DraftResponse | null> {
    const result = await this.query<any>(
      `SELECT * FROM ${this.tableName} WHERE id = $1`,
      [id]
    );
    return result.rows[0] ? this.mapToDraftResponse(result.rows[0]) : null;
  }

  /**
   * Create a new draft response
   */
  async create(data: CreateDraftResponseData): Promise<DraftResponse> {
    const result = await this.query<DraftResponse>(
      `INSERT INTO ${this.tableName}
       (email_id, subject, body, status, confidence, auto_sent)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        data.emailId,
        data.subject,
        data.body,
        data.status,
        data.confidence || null,
        data.autoSent || false
      ]
    );
    return this.mapToDraftResponse(result.rows[0]);
  }

  /**
   * Update a draft response
   */
  async update(id: string, data: UpdateDraftResponseData): Promise<DraftResponse | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.status !== undefined) {
      updates.push(`status = $${paramCount++}`);
      values.push(data.status);
    }
    if (data.reviewedBy !== undefined) {
      updates.push(`reviewed_by = $${paramCount++}`);
      values.push(data.reviewedBy);
    }
    if (data.reviewedAt !== undefined) {
      updates.push(`reviewed_at = $${paramCount++}`);
      values.push(data.reviewedAt);
    }
    if (data.finalBody !== undefined) {
      updates.push(`final_body = $${paramCount++}`);
      values.push(data.finalBody);
    }
    if (data.sentMessageId !== undefined) {
      updates.push(`sent_message_id = $${paramCount++}`);
      values.push(data.sentMessageId);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    const result = await this.query<DraftResponse>(
      `UPDATE ${this.tableName}
       SET ${updates.join(', ')}
       WHERE id = $${paramCount}
       RETURNING *`,
      values
    );

    return result.rows[0] ? this.mapToDraftResponse(result.rows[0]) : null;
  }

  /**
   * Find drafts by email ID
   */
  async findByEmailId(emailId: string): Promise<DraftResponse[]> {
    const result = await this.query<DraftResponse>(
      `SELECT * FROM ${this.tableName}
       WHERE email_id = $1
       ORDER BY generated_at DESC`,
      [emailId]
    );
    return result.rows.map(row => this.mapToDraftResponse(row));
  }

  /**
   * Find drafts by status
   */
  async findByStatus(status: DraftStatus, limit = 50, offset = 0): Promise<DraftResponse[]> {
    const result = await this.query<DraftResponse>(
      `SELECT * FROM ${this.tableName}
       WHERE status = $1
       ORDER BY generated_at DESC
       LIMIT $2 OFFSET $3`,
      [status, limit, offset]
    );
    return result.rows.map(row => this.mapToDraftResponse(row));
  }

  /**
   * Find pending drafts (awaiting review)
   */
  async findPending(limit = 50, offset = 0): Promise<DraftResponse[]> {
    return this.findByStatus('pending_review', limit, offset);
  }

  /**
   * Find auto-sent drafts
   */
  async findAutoSent(limit = 50): Promise<DraftResponse[]> {
    const result = await this.query<DraftResponse>(
      `SELECT * FROM ${this.tableName}
       WHERE auto_sent = true
       ORDER BY generated_at DESC
       LIMIT $1`,
      [limit]
    );
    return result.rows.map(row => this.mapToDraftResponse(row));
  }

  /**
   * Get draft statistics
   */
  async getStats(): Promise<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    autoSent: number;
  }> {
    const result = await this.query<{
      status: string;
      auto_sent: boolean;
      count: string;
    }>(
      `SELECT status, auto_sent, COUNT(*) as count
       FROM ${this.tableName}
       GROUP BY status, auto_sent`
    );

    const stats = {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      autoSent: 0
    };

    result.rows.forEach(row => {
      const count = parseInt(row.count, 10);
      stats.total += count;

      if (row.auto_sent) {
        stats.autoSent += count;
      }

      switch (row.status) {
        case 'pending_review':
          stats.pending += count;
          break;
        case 'approved':
        case 'sent':
          stats.approved += count;
          break;
        case 'rejected':
          stats.rejected += count;
          break;
      }
    });

    return stats;
  }

  /**
   * Get approval rate for a specific time period
   */
  async getApprovalRate(startDate: Date, endDate: Date): Promise<number> {
    const result = await this.query<{
      total: string;
      approved: string;
    }>(
      `SELECT 
         COUNT(*) as total,
         SUM(CASE WHEN status IN ('approved', 'sent', 'edited') THEN 1 ELSE 0 END) as approved
       FROM ${this.tableName}
       WHERE generated_at BETWEEN $1 AND $2`,
      [startDate, endDate]
    );

    const total = parseInt(result.rows[0].total, 10);
    const approved = parseInt(result.rows[0].approved, 10);

    return total > 0 ? approved / total : 0;
  }

  /**
   * Find drafts with filters
   */
  async findWithFilters(
    filters: {
      status?: DraftStatus;
      confidenceMin?: number;
      dateFrom?: Date;
      dateTo?: Date;
      category?: string;
    },
    limit: number,
    offset: number
  ): Promise<DraftResponse[]> {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramCount = 1;

    // Status filter
    if (filters.status) {
      conditions.push(`d.status = $${paramCount++}`);
      params.push(filters.status);
    }

    // Confidence filter
    if (filters.confidenceMin !== undefined) {
      conditions.push(`d.confidence >= $${paramCount++}`);
      params.push(filters.confidenceMin);
    }

    // Date range filters
    if (filters.dateFrom) {
      conditions.push(`d.generated_at >= $${paramCount++}`);
      params.push(filters.dateFrom);
    }

    if (filters.dateTo) {
      conditions.push(`d.generated_at <= $${paramCount++}`);
      params.push(filters.dateTo);
    }

    // Category filter (join with emails table)
    if (filters.category) {
      conditions.push(`e.category = $${paramCount++}`);
      params.push(filters.category);
    }

    // Add limit and offset
    params.push(limit, offset);

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    const query = `
      SELECT d.*
      FROM ${this.tableName} d
      LEFT JOIN emails e ON d.email_id = e.id
      ${whereClause}
      ORDER BY d.generated_at DESC
      LIMIT $${paramCount++} OFFSET $${paramCount++}
    `;

    const result = await this.query<DraftResponse>(query, params);
    return result.rows.map(row => this.mapToDraftResponse(row));
  }

  /**
   * Map database row to DraftResponse interface
   */
  private mapToDraftResponse(row: any): DraftResponse {
    return {
      id: row.id,
      emailId: row.email_id,
      subject: row.subject,
      body: row.body,
      generatedAt: row.generated_at,
      status: row.status,
      confidence: row.confidence ? parseFloat(row.confidence) : undefined,
      reviewedBy: row.reviewed_by,
      reviewedAt: row.reviewed_at,
      finalBody: row.final_body,
      sentMessageId: row.sent_message_id,
      autoSent: row.auto_sent,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
