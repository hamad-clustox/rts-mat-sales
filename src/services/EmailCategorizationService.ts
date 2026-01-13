/**
 * Email Categorization Service
 * Uses OpenAI LLM to classify emails into categories with confidence scores
 */

import OpenAI from 'openai';
import { Email, EmailCategory, EmailCategoryType } from '../models/interfaces';
import { config } from '../config/env';

export interface CategorizationConfig {
  openaiApiKey: string;
  model: string;
  confidenceThreshold: number;
  temperature: number;
  maxTokens: number;
}

export interface CategorizationResult {
  category: EmailCategoryType;
  confidence: number;
  reasoning: string;
}

/**
 * EmailCategorizationService
 * Handles LLM-based email classification
 */
export class EmailCategorizationService {
  private openai: OpenAI;
  private config: CategorizationConfig;

  constructor(categorizationConfig?: Partial<CategorizationConfig>) {
    this.config = {
      openaiApiKey: categorizationConfig?.openaiApiKey || config.openai.apiKey,
      model: categorizationConfig?.model || config.openai.model,
      confidenceThreshold: categorizationConfig?.confidenceThreshold || config.app.categorizationThreshold,
      temperature: categorizationConfig?.temperature || 0.3,
      maxTokens: categorizationConfig?.maxTokens || 500,
    };

    if (!this.config.openaiApiKey) {
      throw new Error('OpenAI API key is required for email categorization');
    }

    this.openai = new OpenAI({
      apiKey: this.config.openaiApiKey,
    });
  }

  /**
   * Categorize an email using LLM
   * @param email - Email to categorize
   * @returns Email category with confidence score
   */
  async categorizeEmail(email: Email): Promise<EmailCategory> {
    try {
      const startTime = Date.now();

      // Build prompt with email context
      const prompt = this.buildCategorizationPrompt(email);

      // Call OpenAI API
      const response = await this.openai.chat.completions.create({
        model: this.config.model,
        messages: [
          {
            role: 'system',
            content: this.getSystemPrompt(),
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: this.config.temperature,
        max_tokens: this.config.maxTokens,
      });

      const processingTime = Date.now() - startTime;
      console.log(`Email categorization completed in ${processingTime}ms`);

      // Parse response
      const result = this.parseCategorizationResponse(response.choices[0]?.message?.content || '');

      // Check confidence threshold
      if (result.confidence < this.config.confidenceThreshold) {
        return {
          category: 'manual_review',
          confidence: result.confidence,
          reasoning: `Low confidence (${(result.confidence * 100).toFixed(1)}%). Original: ${result.category}. ${result.reasoning}`,
        };
      }

      return {
        category: result.category,
        confidence: result.confidence,
        reasoning: result.reasoning,
      };
    } catch (error) {
      console.error('Email categorization failed:', error);
      
      // Return manual review on error
      return {
        category: 'manual_review',
        confidence: 0,
        reasoning: `Categorization error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Get system prompt for categorization
   * @returns System prompt
   * @private
   */
  private getSystemPrompt(): string {
    return `You are an email classification assistant for RTS, an event management company. 
Your task is to categorize incoming emails into one of the following categories:

1. event_inquiry - Questions about hosting events, venue availability, event planning
2. booking_confirmation - Requests to confirm bookings, booking status inquiries
3. technical_question - Technical issues, equipment questions, AV setup inquiries
4. participant_query - Questions from event participants about schedules, locations, registration
5. vendor_communication - Communications from vendors, suppliers, partners

Analyze the email content and respond with a JSON object containing:
- category: one of the categories above
- confidence: a number between 0 and 1 indicating your confidence
- reasoning: brief explanation of why you chose this category

Consider:
- Subject line and body content
- Sender information
- Key phrases and intent
- Context clues

Be decisive but honest about confidence. If the email doesn't clearly fit any category or contains multiple intents, lower the confidence score.`;
  }

  /**
   * Build categorization prompt with email context
   * @param email - Email to categorize
   * @returns Formatted prompt
   * @private
   */
  private buildCategorizationPrompt(email: Email): string {
    // Extract sender name from email address
    const senderName = this.extractSenderName(email.fromAddress);

    // Truncate body if too long (keep first 1000 characters)
    const bodyPreview = email.body.length > 1000 
      ? email.body.substring(0, 1000) + '...[truncated]'
      : email.body;

    return `Categorize this email:

From: ${senderName} <${email.fromAddress}>
Subject: ${email.subject}

Email Body:
${bodyPreview}

Respond with JSON only:
{
  "category": "category_name",
  "confidence": 0.95,
  "reasoning": "Brief explanation"
}`;
  }

  /**
   * Parse LLM response and extract category information
   * @param response - LLM response text
   * @returns Categorization result
   * @private
   */
  private parseCategorizationResponse(response: string): CategorizationResult {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      // Validate category
      const validCategories: EmailCategoryType[] = [
        'event_inquiry',
        'booking_confirmation',
        'technical_question',
        'participant_query',
        'vendor_communication',
      ];

      const category = parsed.category as EmailCategoryType;
      if (!validCategories.includes(category)) {
        throw new Error(`Invalid category: ${category}`);
      }

      // Validate confidence
      const confidence = parseFloat(parsed.confidence);
      if (isNaN(confidence) || confidence < 0 || confidence > 1) {
        throw new Error(`Invalid confidence: ${parsed.confidence}`);
      }

      return {
        category,
        confidence,
        reasoning: parsed.reasoning || 'No reasoning provided',
      };
    } catch (error) {
      console.error('Failed to parse categorization response:', error);
      console.error('Response:', response);

      // Return manual review on parse error
      return {
        category: 'manual_review',
        confidence: 0,
        reasoning: `Failed to parse LLM response: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * Extract sender name from email address
   * @param fromAddress - Email from address
   * @returns Sender name
   * @private
   */
  private extractSenderName(fromAddress: string): string {
    // Try to extract name from "Name <email@domain.com>" format
    const nameMatch = fromAddress.match(/^(.+?)\s*<.+>$/);
    if (nameMatch) {
      return nameMatch[1].trim().replace(/['"]/g, '');
    }

    // If no name, extract from email address
    const emailMatch = fromAddress.match(/^([^@]+)@/);
    if (emailMatch) {
      return emailMatch[1].replace(/[._-]/g, ' ').trim();
    }

    return fromAddress;
  }

  /**
   * Batch categorize multiple emails
   * @param emails - Array of emails to categorize
   * @returns Array of categorization results
   */
  async categorizeEmails(emails: Email[]): Promise<EmailCategory[]> {
    const results: EmailCategory[] = [];

    for (const email of emails) {
      try {
        const category = await this.categorizeEmail(email);
        results.push(category);
      } catch (error) {
        console.error(`Failed to categorize email ${email.id}:`, error);
        results.push({
          category: 'manual_review',
          confidence: 0,
          reasoning: `Batch categorization error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        });
      }
    }

    return results;
  }

  /**
   * Get categorization statistics
   * @param categories - Array of categorization results
   * @returns Statistics object
   */
  getCategorizationStats(categories: EmailCategory[]): {
    total: number;
    byCategory: Record<string, number>;
    averageConfidence: number;
    lowConfidenceCount: number;
  } {
    const byCategory: Record<string, number> = {};
    let totalConfidence = 0;
    let lowConfidenceCount = 0;

    for (const category of categories) {
      byCategory[category.category] = (byCategory[category.category] || 0) + 1;
      totalConfidence += category.confidence;
      
      if (category.confidence < this.config.confidenceThreshold) {
        lowConfidenceCount++;
      }
    }

    return {
      total: categories.length,
      byCategory,
      averageConfidence: categories.length > 0 ? totalConfidence / categories.length : 0,
      lowConfidenceCount,
    };
  }
}
