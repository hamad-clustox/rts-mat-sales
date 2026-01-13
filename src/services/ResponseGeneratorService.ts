/**
 * Response Generator Service
 * Generates draft responses and handles response template matching
 */

import OpenAI from 'openai';
import { config } from '../config/env';
import {
  Email,
  EmailCategory,
  DraftResponse,
  ResponseTemplate,
  EmailCategoryType,
  TemplateVariable
} from '../models/interfaces';
import {
  EmailRepository,
  DraftResponseRepository,
  ResponseTemplateRepository
} from '../models/repositories';

export interface HistoricalResponse {
  subject: string;
  body: string;
  category: EmailCategoryType;
  approvalRate: number;
}

export interface GenerateDraftOptions {
  includeHistory?: boolean;
  maxHistoricalResponses?: number;
  useTemplate?: boolean;
}

export interface ResponseGenerationResult {
  draft: DraftResponse;
  templateUsed?: ResponseTemplate;
  historicalResponsesUsed: number;
}

export class ResponseGeneratorService {
  private openai: OpenAI;
  private emailRepository: EmailRepository;
  private draftRepository: DraftResponseRepository;
  private templateRepository: ResponseTemplateRepository;

  constructor(
    emailRepository?: EmailRepository,
    draftRepository?: DraftResponseRepository,
    templateRepository?: ResponseTemplateRepository
  ) {
    this.openai = new OpenAI({
      apiKey: config.openai.apiKey,
    });
    this.emailRepository = emailRepository || new EmailRepository();
    this.draftRepository = draftRepository || new DraftResponseRepository();
    this.templateRepository = templateRepository || new ResponseTemplateRepository();
  }

  /**
   * Generate a draft response for an email
   * @param email - Email to generate response for
   * @param category - Email category
   * @param options - Generation options
   * @returns Generated draft response
   */
  async generateDraft(
    email: Email,
    category: EmailCategory,
    options: GenerateDraftOptions = {}
  ): Promise<ResponseGenerationResult> {
    const {
      includeHistory = true,
      maxHistoricalResponses = 3,
      useTemplate = true
    } = options;

    // Retrieve similar historical responses
    const historicalResponses = includeHistory
      ? await this.findSimilarResponses(email, category.category, maxHistoricalResponses)
      : [];

    // Find matching template
    const template = useTemplate
      ? await this.findBestTemplate(category.category)
      : undefined;

    // Generate response using LLM
    const responseBody = await this.generateResponseWithLLM(
      email,
      category,
      historicalResponses,
      template
    );

    // Create draft response in database
    const draft = await this.draftRepository.create({
      emailId: email.id,
      subject: this.generateSubject(email),
      body: responseBody,
      status: 'pending_review',
      confidence: category.confidence,
      autoSent: false
    });

    // Track template usage if used
    if (template) {
      await this.templateRepository.incrementUsage(template.id);
    }

    return {
      draft,
      templateUsed: template,
      historicalResponsesUsed: historicalResponses.length
    };
  }

  /**
   * Find similar historical responses
   * @param email - Current email
   * @param category - Email category
   * @param limit - Maximum number of responses to return
   * @returns Array of historical responses
   */
  async findSimilarResponses(
    email: Email,
    category: EmailCategoryType,
    limit: number = 3
  ): Promise<HistoricalResponse[]> {
    // Find emails in the same category
    const similarEmails = await this.emailRepository.findByCategory(category, 50);

    // Get approved drafts for these emails
    const historicalResponses: HistoricalResponse[] = [];

    for (const similarEmail of similarEmails) {
      if (similarEmail.id === email.id) continue; // Skip current email

      const drafts = await this.draftRepository.findByEmailId(similarEmail.id);
      const approvedDrafts = drafts.filter(
        d => d.status === 'approved' || d.status === 'sent' || d.status === 'edited'
      );

      for (const draft of approvedDrafts) {
        // Calculate approval rate (simplified - using 1.0 for approved drafts)
        const approvalRate = draft.status === 'approved' || draft.status === 'sent' ? 1.0 : 0.8;

        historicalResponses.push({
          subject: draft.subject,
          body: draft.finalBody || draft.body,
          category: category,
          approvalRate
        });

        if (historicalResponses.length >= limit) {
          break;
        }
      }

      if (historicalResponses.length >= limit) {
        break;
      }
    }

    // Sort by approval rate
    return historicalResponses
      .sort((a, b) => b.approvalRate - a.approvalRate)
      .slice(0, limit);
  }

  /**
   * Find best matching template for category
   * @param category - Email category
   * @returns Best matching template or undefined
   */
  async findBestTemplate(category: EmailCategoryType): Promise<ResponseTemplate | undefined> {
    const template = await this.templateRepository.getBestTemplateForCategory(category);
    return template || undefined;
  }

  /**
   * Match and substitute template variables
   * @param template - Response template
   * @param email - Email to extract variables from
   * @returns Template with substituted variables
   */
  async substituteTemplateVariables(
    template: ResponseTemplate,
    email: Email
  ): Promise<string> {
    let result = template.template;
    const variables = this.extractVariables(email);

    // Substitute each variable
    for (const variable of template.variables) {
      const value = variables.find(v => v.name === variable)?.value || `[${variable}]`;
      const regex = new RegExp(`\\{\\{${variable}\\}\\}`, 'g');
      result = result.replace(regex, value);
    }

    return result;
  }

  /**
   * Extract variables from email for template substitution
   * @param email - Email to extract from
   * @returns Array of template variables
   */
  private extractVariables(email: Email): TemplateVariable[] {
    const variables: TemplateVariable[] = [];

    // Extract sender name from email address
    const senderName = this.extractSenderName(email.fromAddress);
    variables.push({ name: 'senderName', value: senderName });

    // Extract other common variables
    variables.push({ name: 'subject', value: email.subject });

    // Add more variable extraction logic as needed
    // (e.g., event dates, venue names, etc.)

    return variables;
  }

  /**
   * Extract sender name from email address
   * @param fromAddress - Email from address
   * @returns Extracted name
   */
  private extractSenderName(fromAddress: string): string {
    // Try to extract name from "Name <email@example.com>" format
    const match = fromAddress.match(/^([^<]+)</);
    if (match) {
      return match[1].trim();
    }

    // Fallback: use part before @ in email
    const emailMatch = fromAddress.match(/([^@]+)@/);
    if (emailMatch) {
      return emailMatch[1].replace(/[._]/g, ' ').trim();
    }

    return 'there';
  }

  /**
   * Generate subject line for response
   * @param email - Original email
   * @returns Response subject
   */
  private generateSubject(email: Email): string {
    const subject = email.subject.trim();
    
    // If already a reply, keep the subject
    if (subject.toLowerCase().startsWith('re:')) {
      return subject;
    }

    return `Re: ${subject}`;
  }

  /**
   * Generate response using LLM
   * @param email - Email to respond to
   * @param category - Email category
   * @param historicalResponses - Similar historical responses
   * @param template - Response template if available
   * @returns Generated response body
   */
  private async generateResponseWithLLM(
    email: Email,
    category: EmailCategory,
    historicalResponses: HistoricalResponse[],
    template?: ResponseTemplate
  ): Promise<string> {
    // Extract personalization details
    const senderName = this.extractSenderName(email.fromAddress);
    const eventDetails = this.extractEventDetails(email);

    // Get thread history for context
    const threadHistory = await this.getThreadContext(email);

    // Build the prompt
    const prompt = this.buildPrompt(
      email,
      category,
      senderName,
      eventDetails,
      threadHistory,
      historicalResponses,
      template
    );

    try {
      // Call OpenAI API
      const completion = await this.openai.chat.completions.create({
        model: config.openai.model,
        messages: [
          {
            role: 'system',
            content: this.getSystemPrompt()
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 500,
      });

      const responseBody = completion.choices[0]?.message?.content?.trim();

      if (!responseBody) {
        throw new Error('Empty response from LLM');
      }

      // Validate response quality
      this.validateResponse(responseBody, email);

      return responseBody;
    } catch (error: any) {
      console.error('LLM response generation failed:', error);
      
      // Fallback to template if available
      if (template) {
        return await this.substituteTemplateVariables(template, email);
      }

      throw new Error(`Failed to generate response: ${error.message}`);
    }
  }

  /**
   * Get system prompt for LLM
   * @returns System prompt defining assistant behavior
   */
  private getSystemPrompt(): string {
    return `You are an email assistant for RTS, an event management company. Your role is to generate professional, friendly, and helpful email responses.

Guidelines:
- Address the sender by name
- Maintain a professional yet warm tone
- Be concise and clear (under 200 words)
- Answer all questions completely
- Include relevant event details when applicable
- Use proper email etiquette
- Be helpful and solution-oriented
- Match the tone and formality of the incoming email

Do not:
- Make promises you cannot keep
- Provide information not given in the context
- Use overly casual language
- Include placeholder text like [INSERT DETAILS]
- Add signatures or closings (these will be added automatically)`;
  }

  /**
   * Build prompt for LLM
   * @param email - Email to respond to
   * @param category - Email category
   * @param senderName - Extracted sender name
   * @param eventDetails - Extracted event details
   * @param threadHistory - Email thread context
   * @param historicalResponses - Similar historical responses
   * @param template - Response template if available
   * @returns Formatted prompt
   */
  private buildPrompt(
    email: Email,
    category: EmailCategory,
    senderName: string,
    eventDetails: string[],
    threadHistory: string,
    historicalResponses: HistoricalResponse[],
    template?: ResponseTemplate
  ): string {
    const parts: string[] = [];

    parts.push(`Category: ${category.category.replace(/_/g, ' ')}`);
    parts.push(`Confidence: ${(category.confidence * 100).toFixed(0)}%`);
    parts.push('');

    parts.push('=== INCOMING EMAIL ===');
    parts.push(`From: ${email.fromAddress}`);
    parts.push(`Subject: ${email.subject}`);
    parts.push('');
    parts.push(email.body);
    parts.push('');

    if (threadHistory) {
      parts.push('=== THREAD HISTORY ===');
      parts.push(threadHistory);
      parts.push('');
    }

    if (eventDetails.length > 0) {
      parts.push('=== EXTRACTED EVENT DETAILS ===');
      parts.push(eventDetails.join('\n'));
      parts.push('');
    }

    if (historicalResponses.length > 0) {
      parts.push('=== SIMILAR APPROVED RESPONSES ===');
      parts.push('Use these as examples of tone and structure:');
      parts.push('');
      historicalResponses.forEach((response, index) => {
        parts.push(`Example ${index + 1}:`);
        parts.push(response.body);
        parts.push('');
      });
    }

    if (template) {
      parts.push('=== SUGGESTED TEMPLATE ===');
      parts.push(template.template);
      parts.push('');
    }

    parts.push('=== TASK ===');
    parts.push(`Generate a professional response to ${senderName} addressing their inquiry.`);
    parts.push('Include all necessary information and maintain RTS brand voice.');
    parts.push('');
    parts.push('Response:');

    return parts.join('\n');
  }

  /**
   * Get thread context for email
   * @param email - Current email
   * @returns Formatted thread history
   */
  private async getThreadContext(email: Email): Promise<string> {
    try {
      const threadEmails = await this.emailRepository.findByThreadId(email.threadId);
      
      if (threadEmails.length <= 1) {
        return '';
      }

      // Get previous emails in thread (excluding current)
      const previousEmails = threadEmails
        .filter(e => e.id !== email.id && e.receivedAt < email.receivedAt)
        .sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime())
        .slice(-3); // Last 3 emails for context

      if (previousEmails.length === 0) {
        return '';
      }

      const context = previousEmails.map(e => {
        return `From: ${e.fromAddress}\nDate: ${e.receivedAt.toISOString()}\n${e.body}`;
      }).join('\n\n---\n\n');

      return context;
    } catch (error) {
      console.error('Failed to get thread context:', error);
      return '';
    }
  }

  /**
   * Extract event details from email body
   * @param email - Email to extract from
   * @returns Array of extracted event details
   */
  private extractEventDetails(email: Email): string[] {
    const details: string[] = [];
    const text = `${email.subject} ${email.body}`;

    // Extract dates (simple pattern matching)
    const datePatterns = [
      /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g,
      /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}\b/gi,
      /\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b/gi
    ];

    for (const pattern of datePatterns) {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(match => details.push(`Date mentioned: ${match}`));
      }
    }

    // Extract venue/location mentions
    const venueKeywords = ['venue', 'location', 'address', 'hall', 'center', 'hotel'];
    const lines = text.split('\n');
    
    for (const line of lines) {
      const lowerLine = line.toLowerCase();
      if (venueKeywords.some(keyword => lowerLine.includes(keyword))) {
        details.push(`Venue info: ${line.trim()}`);
      }
    }

    // Extract participant count
    const participantMatch = text.match(/(\d+)\s*(?:people|guests|participants|attendees)/i);
    if (participantMatch) {
      details.push(`Participants: ${participantMatch[1]}`);
    }

    return details.slice(0, 5); // Limit to 5 most relevant details
  }

  /**
   * Validate response completeness and quality
   * @param response - Generated response
   * @param email - Original email
   * @throws Error if response is invalid
   */
  private validateResponse(response: string, email: Email): void {
    // Check minimum length
    if (response.length < 50) {
      throw new Error('Response too short');
    }

    // Check maximum length
    if (response.length > 2000) {
      throw new Error('Response too long');
    }

    // Check for placeholder text
    const placeholders = ['[INSERT', '[TODO', 'XXX', '{{', '}}'];
    for (const placeholder of placeholders) {
      if (response.includes(placeholder)) {
        throw new Error(`Response contains placeholder: ${placeholder}`);
      }
    }

    // Check that response is not just repeating the question
    const emailWords = new Set(email.body.toLowerCase().split(/\s+/));
    const responseWords = response.toLowerCase().split(/\s+/);
    const uniqueWords = responseWords.filter(word => !emailWords.has(word));
    
    if (uniqueWords.length < responseWords.length * 0.3) {
      throw new Error('Response lacks original content');
    }
  }
}
