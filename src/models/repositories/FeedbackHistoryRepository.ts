import { BaseRepository } from './BaseRepository';
import {
  FeedbackHistory,
  CreateFeedbackData,
  FeedbackAction
} from '../interfaces';

/**
 * Repository for FeedbackHistory entity
 * Handles all database operations related to feedback history
 */
export class FeedbackHistoryRepository extends BaseRepository<FeedbackHistory> {
  constructor() {
    super('feedback_history');
  }

  /**
   * Create a new feedback record
   */
  async create(data: CreateFeedbackData): Promise<FeedbackHistory> {
    const result = await this.query<FeedbackHistory>(
      `INSERT INTO ${this.tableName}
       (draft_id, action, original_response, final_response, edit_distance, rejection_reason, reviewed_by, reviewed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        data.draftId,
        data.action,
        data.originalResponse,
        data.finalResponse || null,
        data.editDistance || null,
        data.rejectionReason || null,
        data.reviewedBy,
        data.reviewedAt
      ]
    );
    return this.mapToFeedbackHistory(result.rows[0]);
  }

  /**
   * Find feedback by draft ID
   */
  async findByDraftId(draftId: string): Promise<FeedbackHistory[]> {
    const result = await this.query<FeedbackHistory>(
      `SELECT * FROM ${this.tableName}
       WHERE draft_id = $1
       ORDER BY reviewed_at DESC`,
      [draftId]
    );
    return result.rows.map(row => this.mapToFeedbackHistory(row));
  }

  /**
   * Find feedback by action type
   */
  async findByAction(action: FeedbackAction, limit = 100): Promise<FeedbackHistory[]> {
    const result = await this.query<FeedbackHistory>(
      `SELECT * FROM ${this.tableName}
       WHERE action = $1
       ORDER BY reviewed_at DESC
       LIMIT $2`,
      [action, limit]
    );
    return result.rows.map(row => this.mapToFeedbackHistory(row));
  }

  /**
   * Find unprocessed feedback for learning
   */
  async findUnprocessedForLearning(limit = 100): Promise<FeedbackHistory[]> {
    const result = await this.query<FeedbackHistory>(
      `SELECT * FROM ${this.tableName}
       WHERE processed_for_learning = false
       ORDER BY reviewed_at ASC
       LIMIT $1`,
      [limit]
    );
    return result.rows.map(row => this.mapToFeedbackHistory(row));
  }

  /**
   * Mark feedback as processed for learning
   */
  async markAsProcessed(id: string): Promise<void> {
    await this.query(
      `UPDATE ${this.tableName}
       SET processed_for_learning = true
       WHERE id = $1`,
      [id]
    );
  }

  /**
   * Mark multiple feedback records as processed
   */
  async markManyAsProcessed(ids: string[]): Promise<void> {
    if (ids.length === 0) return;

    await this.query(
      `UPDATE ${this.tableName}
       SET processed_for_learning = true
       WHERE id = ANY($1)`,
      [ids]
    );
  }

  /**
   * Get feedback statistics
   */
  async getStats(startDate?: Date, endDate?: Date): Promise<{
    total: number;
    approved: number;
    edited: number;
    rejected: number;
    avgEditDistance: number;
    processedForLearning: number;
  }> {
    let query = `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN action = 'approved' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN action = 'edited' THEN 1 ELSE 0 END) as edited,
        SUM(CASE WHEN action = 'rejected' THEN 1 ELSE 0 END) as rejected,
        AVG(edit_distance) as avg_edit_distance,
        SUM(CASE WHEN processed_for_learning = true THEN 1 ELSE 0 END) as processed_for_learning
      FROM ${this.tableName}
    `;

    const params: any[] = [];
    if (startDate && endDate) {
      query += ' WHERE reviewed_at BETWEEN $1 AND $2';
      params.push(startDate, endDate);
    }

    const result = await this.query<{
      total: string;
      approved: string;
      edited: string;
      rejected: string;
      avg_edit_distance: string;
      processed_for_learning: string;
    }>(query, params);

    const row = result.rows[0];
    return {
      total: parseInt(row.total, 10),
      approved: parseInt(row.approved, 10),
      edited: parseInt(row.edited, 10),
      rejected: parseInt(row.rejected, 10),
      avgEditDistance: row.avg_edit_distance ? parseFloat(row.avg_edit_distance) : 0,
      processedForLearning: parseInt(row.processed_for_learning, 10)
    };
  }

  /**
   * Get common rejection reasons
   */
  async getCommonRejectionReasons(limit = 10): Promise<Array<{
    reason: string;
    count: number;
  }>> {
    const result = await this.query<{
      rejection_reason: string;
      count: string;
    }>(
      `SELECT rejection_reason, COUNT(*) as count
       FROM ${this.tableName}
       WHERE action = 'rejected' AND rejection_reason IS NOT NULL
       GROUP BY rejection_reason
       ORDER BY count DESC
       LIMIT $1`,
      [limit]
    );

    return result.rows.map(row => ({
      reason: row.rejection_reason,
      count: parseInt(row.count, 10)
    }));
  }

  /**
   * Get average edit distance over time
   */
  async getEditDistanceTrend(days = 30): Promise<Array<{
    date: string;
    avgEditDistance: number;
    count: number;
  }>> {
    const result = await this.query<{
      date: string;
      avg_edit_distance: string;
      count: string;
    }>(
      `SELECT 
         DATE(reviewed_at) as date,
         AVG(edit_distance) as avg_edit_distance,
         COUNT(*) as count
       FROM ${this.tableName}
       WHERE action = 'edited' 
         AND edit_distance IS NOT NULL
         AND reviewed_at >= NOW() - INTERVAL '${days} days'
       GROUP BY DATE(reviewed_at)
       ORDER BY date ASC`
    );

    return result.rows.map(row => ({
      date: row.date,
      avgEditDistance: parseFloat(row.avg_edit_distance),
      count: parseInt(row.count, 10)
    }));
  }

  /**
   * Map database row to FeedbackHistory interface
   */
  private mapToFeedbackHistory(row: any): FeedbackHistory {
    return {
      id: row.id,
      draftId: row.draft_id,
      action: row.action,
      originalResponse: row.original_response,
      finalResponse: row.final_response,
      editDistance: row.edit_distance,
      rejectionReason: row.rejection_reason,
      reviewedBy: row.reviewed_by,
      reviewedAt: row.reviewed_at,
      processedForLearning: row.processed_for_learning,
      createdAt: row.created_at
    };
  }
}
