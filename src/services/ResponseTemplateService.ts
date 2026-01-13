/**
 * Response Template Service
 * Handles CRUD operations for response templates and tracks usage/approval rates
 */

import {
  ResponseTemplate,
  CreateTemplateData,
  UpdateTemplateData,
  EmailCategoryType
} from '../models/interfaces';
import { ResponseTemplateRepository } from '../models/repositories';

export interface TemplateStats {
  id: string;
  category: EmailCategoryType;
  usageCount: number;
  approvalCount: number;
  approvalRate: number;
  active: boolean;
}

export interface CreateTemplateInput {
  category: EmailCategoryType;
  template: string;
  variables?: string[];
}

export interface UpdateTemplateInput {
  template?: string;
  variables?: string[];
  active?: boolean;
}

export class ResponseTemplateService {
  private templateRepository: ResponseTemplateRepository;

  constructor(templateRepository?: ResponseTemplateRepository) {
    this.templateRepository = templateRepository || new ResponseTemplateRepository();
  }

  /**
   * Create a new response template
   * @param input - Template creation data
   * @returns Created template
   */
  async createTemplate(input: CreateTemplateInput): Promise<ResponseTemplate> {
    // Extract variables from template if not provided
    const variables = input.variables || this.extractVariablesFromTemplate(input.template);

    const data: CreateTemplateData = {
      category: input.category,
      template: input.template,
      variables
    };

    return await this.templateRepository.create(data);
  }

  /**
   * Get template by ID
   * @param id - Template ID
   * @returns Template or null
   */
  async getTemplate(id: string): Promise<ResponseTemplate | null> {
    return await this.templateRepository.findById(id);
  }

  /**
   * Get all templates
   * @param activeOnly - Return only active templates
   * @returns Array of templates
   */
  async getAllTemplates(activeOnly: boolean = false): Promise<ResponseTemplate[]> {
    if (activeOnly) {
      return await this.templateRepository.findActive();
    }
    return await this.templateRepository.findAll();
  }

  /**
   * Get templates by category
   * @param category - Email category
   * @param activeOnly - Return only active templates
   * @returns Array of templates
   */
  async getTemplatesByCategory(
    category: EmailCategoryType,
    activeOnly: boolean = true
  ): Promise<ResponseTemplate[]> {
    return await this.templateRepository.findByCategory(category, activeOnly);
  }

  /**
   * Update a template
   * @param id - Template ID
   * @param input - Update data
   * @returns Updated template or null
   */
  async updateTemplate(
    id: string,
    input: UpdateTemplateInput
  ): Promise<ResponseTemplate | null> {
    const data: UpdateTemplateData = {};

    if (input.template !== undefined) {
      data.template = input.template;
      // Re-extract variables if template changed
      data.variables = input.variables || this.extractVariablesFromTemplate(input.template);
    } else if (input.variables !== undefined) {
      data.variables = input.variables;
    }

    if (input.active !== undefined) {
      data.active = input.active;
    }

    return await this.templateRepository.update(id, data);
  }

  /**
   * Delete a template (soft delete by deactivating)
   * @param id - Template ID
   * @returns Success status
   */
  async deleteTemplate(id: string): Promise<boolean> {
    return await this.templateRepository.deactivate(id);
  }

  /**
   * Activate a template
   * @param id - Template ID
   * @returns Success status
   */
  async activateTemplate(id: string): Promise<boolean> {
    return await this.templateRepository.activate(id);
  }

  /**
   * Deactivate a template
   * @param id - Template ID
   * @returns Success status
   */
  async deactivateTemplate(id: string): Promise<boolean> {
    return await this.templateRepository.deactivate(id);
  }

  /**
   * Record template usage
   * @param id - Template ID
   */
  async recordUsage(id: string): Promise<void> {
    await this.templateRepository.incrementUsage(id);
  }

  /**
   * Record template approval
   * @param id - Template ID
   */
  async recordApproval(id: string): Promise<void> {
    await this.templateRepository.incrementApproval(id);
  }

  /**
   * Get template statistics
   * @param id - Template ID
   * @returns Template statistics
   */
  async getTemplateStats(id: string): Promise<TemplateStats | null> {
    const template = await this.templateRepository.findById(id);
    
    if (!template) {
      return null;
    }

    return {
      id: template.id,
      category: template.category,
      usageCount: template.usageCount,
      approvalCount: template.approvalCount,
      approvalRate: template.usageCount > 0 
        ? template.approvalCount / template.usageCount 
        : 0,
      active: template.active
    };
  }

  /**
   * Get statistics for all templates grouped by category
   * @returns Array of category statistics
   */
  async getCategoryStats(): Promise<Array<{
    category: string;
    totalTemplates: number;
    activeTemplates: number;
    totalUsage: number;
    avgApprovalRate: number;
  }>> {
    return await this.templateRepository.getStats();
  }

  /**
   * Get best performing template for a category
   * @param category - Email category
   * @returns Best template or null
   */
  async getBestTemplate(category: EmailCategoryType): Promise<ResponseTemplate | null> {
    return await this.templateRepository.getBestTemplateForCategory(category);
  }

  /**
   * Substitute variables in template
   * @param template - Template string
   * @param variables - Variable values
   * @returns Template with substituted values
   */
  substituteVariables(
    template: string,
    variables: Record<string, string>
  ): string {
    let result = template;

    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      result = result.replace(regex, value);
    }

    return result;
  }

  /**
   * Extract variable names from template
   * @param template - Template string
   * @returns Array of variable names
   */
  private extractVariablesFromTemplate(template: string): string[] {
    const regex = /\{\{([^}]+)\}\}/g;
    const variables: string[] = [];
    let match;

    while ((match = regex.exec(template)) !== null) {
      const variable = match[1].trim();
      if (!variables.includes(variable)) {
        variables.push(variable);
      }
    }

    return variables;
  }

  /**
   * Validate template format
   * @param template - Template string
   * @returns Validation result
   */
  validateTemplate(template: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check minimum length
    if (template.length < 10) {
      errors.push('Template is too short (minimum 10 characters)');
    }

    // Check maximum length
    if (template.length > 5000) {
      errors.push('Template is too long (maximum 5000 characters)');
    }

    // Check for balanced braces
    const openBraces = (template.match(/\{\{/g) || []).length;
    const closeBraces = (template.match(/\}\}/g) || []).length;
    
    if (openBraces !== closeBraces) {
      errors.push('Unbalanced variable braces {{ }}');
    }

    // Check for empty variables
    if (template.match(/\{\{\s*\}\}/)) {
      errors.push('Empty variable placeholders found');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Clone a template
   * @param id - Template ID to clone
   * @returns New cloned template
   */
  async cloneTemplate(id: string): Promise<ResponseTemplate | null> {
    const original = await this.templateRepository.findById(id);
    
    if (!original) {
      return null;
    }

    const cloned = await this.createTemplate({
      category: original.category,
      template: original.template,
      variables: original.variables
    });

    return cloned;
  }
}
