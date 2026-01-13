import { BaseRepository } from './BaseRepository';
import {
  ResponseTemplate,
  CreateTemplateData,
  UpdateTemplateData,
  EmailCategoryType
} from '../interfaces';

/**
 * Repository for ResponseTemplate entity
 * Handles all database operations related to response templates
 */
export class ResponseTemplateRepository extends BaseRepository<ResponseTemplate> {
  constructor() {
    super('response_templates');
  }

  /**
   * Create a new response template
   */
  async create(data: CreateTemplateData): Promise<ResponseTemplate> {
    const result = await this.query<ResponseTemplate>(
      `INSERT INTO ${this.tableName}
       (category, template, variables)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [data.category, data.template, JSON.stringify(data.variables)]
    );
    return this.mapToResponseTemplate(result.rows[0]);
  }

  /**
   * Update a response template
   */
  async update(id: string, data: UpdateTemplateData): Promise<ResponseTemplate | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.template !== undefined) {
      updates.push(`template = $${paramCount++}`);
      values.push(data.template);
    }
    if (data.variables !== undefined) {
      updates.push(`variables = $${paramCount++}`);
      values.push(JSON.stringify(data.variables));
    }
    if (data.usageCount !== undefined) {
      updates.push(`usage_count = $${paramCount++}`);
      values.push(data.usageCount);
    }
    if (data.approvalCount !== undefined) {
      updates.push(`approval_count = $${paramCount++}`);
      values.push(data.approvalCount);
    }
    if (data.active !== undefined) {
      updates.push(`active = $${paramCount++}`);
      values.push(data.active);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    const result = await this.query<ResponseTemplate>(
      `UPDATE ${this.tableName}
       SET ${updates.join(', ')}
       WHERE id = $${paramCount}
       RETURNING *`,
      values
    );

    return result.rows[0] ? this.mapToResponseTemplate(result.rows[0]) : null;
  }

  /**
   * Find templates by category
   */
  async findByCategory(category: EmailCategoryType, activeOnly = true): Promise<ResponseTemplate[]> {
    const query = activeOnly
      ? `SELECT * FROM ${this.tableName} WHERE category = $1 AND active = true ORDER BY approval_count DESC`
      : `SELECT * FROM ${this.tableName} WHERE category = $1 ORDER BY approval_count DESC`;

    const result = await this.query<ResponseTemplate>(query, [category]);
    return result.rows.map(row => this.mapToResponseTemplate(row));
  }

  /**
   * Find all active templates
   */
  async findActive(): Promise<ResponseTemplate[]> {
    const result = await this.query<ResponseTemplate>(
      `SELECT * FROM ${this.tableName}
       WHERE active = true
       ORDER BY category, approval_count DESC`
    );
    return result.rows.map(row => this.mapToResponseTemplate(row));
  }

  /**
   * Increment usage count
   */
  async incrementUsage(id: string): Promise<void> {
    await this.query(
      `UPDATE ${this.tableName}
       SET usage_count = usage_count + 1
       WHERE id = $1`,
      [id]
    );
  }

  /**
   * Increment approval count
   */
  async incrementApproval(id: string): Promise<void> {
    await this.query(
      `UPDATE ${this.tableName}
       SET approval_count = approval_count + 1
       WHERE id = $1`,
      [id]
    );
  }

  /**
   * Get template with highest approval rate for category
   */
  async getBestTemplateForCategory(category: EmailCategoryType): Promise<ResponseTemplate | null> {
    const result = await this.query<ResponseTemplate>(
      `SELECT * FROM ${this.tableName}
       WHERE category = $1 AND active = true AND usage_count > 0
       ORDER BY (approval_count::float / usage_count::float) DESC, usage_count DESC
       LIMIT 1`,
      [category]
    );
    return result.rows[0] ? this.mapToResponseTemplate(result.rows[0]) : null;
  }

  /**
   * Get template statistics
   */
  async getStats(): Promise<Array<{
    category: string;
    totalTemplates: number;
    activeTemplates: number;
    totalUsage: number;
    avgApprovalRate: number;
  }>> {
    const result = await this.query<{
      category: string;
      total_templates: string;
      active_templates: string;
      total_usage: string;
      avg_approval_rate: string;
    }>(
      `SELECT 
         category,
         COUNT(*) as total_templates,
         SUM(CASE WHEN active = true THEN 1 ELSE 0 END) as active_templates,
         SUM(usage_count) as total_usage,
         AVG(CASE WHEN usage_count > 0 THEN approval_count::float / usage_count::float ELSE 0 END) as avg_approval_rate
       FROM ${this.tableName}
       GROUP BY category
       ORDER BY category`
    );

    return result.rows.map(row => ({
      category: row.category,
      totalTemplates: parseInt(row.total_templates, 10),
      activeTemplates: parseInt(row.active_templates, 10),
      totalUsage: parseInt(row.total_usage, 10),
      avgApprovalRate: parseFloat(row.avg_approval_rate)
    }));
  }

  /**
   * Deactivate a template
   */
  async deactivate(id: string): Promise<boolean> {
    const result = await this.query(
      `UPDATE ${this.tableName}
       SET active = false
       WHERE id = $1`,
      [id]
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Activate a template
   */
  async activate(id: string): Promise<boolean> {
    const result = await this.query(
      `UPDATE ${this.tableName}
       SET active = true
       WHERE id = $1`,
      [id]
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Map database row to ResponseTemplate interface
   */
  private mapToResponseTemplate(row: any): ResponseTemplate {
    return {
      id: row.id,
      category: row.category,
      template: row.template,
      variables: row.variables || [],
      usageCount: row.usage_count,
      approvalCount: row.approval_count,
      active: row.active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
