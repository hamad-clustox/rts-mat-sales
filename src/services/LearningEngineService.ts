import {
  FeedbackHistoryRepository,
  DraftResponseRepository,
  EmailRepository,
  ResponseTemplateRepository
} from '../models/repositories';
import {
  FeedbackHistory,
  CreateFeedbackData,
  EmailCategoryType
} from '../models/interfaces';

/**
 * Learning Engine Service
 * Handles feedback collection, learning from corrections, and performance metrics
 */
export class LearningEngineService {
  private feedbackRepo: FeedbackHistoryRepository;
  private draftRepo: DraftResponseRepository;
  private emailRepo: EmailRepository;
  private templateRepo: ResponseTemplateRepository;

  constructor() {
    this.feedbackRepo = new FeedbackHistoryRepository();
    this.draftRepo = new DraftResponseRepository();
    this.emailRepo = new EmailRepository();
    this.templateRepo = new ResponseTemplateRepository();
  }

  // ============================================================================
  // FEEDBACK COLLECTION (Task 7.1)
  // ============================================================================

  /**
   * Record feedback when a draft is approved
   * Requirements: 5.1, 5.3
   */
  async recordApproval(
    draftId: string,
    reviewedBy: string
  ): Promise<FeedbackHistory> {
    const draft = await this.draftRepo.findById(draftId);
    if (!draft) {
      throw new Error(`Draft not found: ${draftId}`);
    }

    const feedbackData: CreateFeedbackData = {
      draftId,
      action: 'approved',
      originalResponse: draft.body,
      finalResponse: draft.body,
      editDistance: 0,
      reviewedBy,
      reviewedAt: new Date()
    };

    return this.feedbackRepo.create(feedbackData);
  }

  /**
   * Record feedback when a draft is edited
   * Calculates edit distance and stores the modifications
   * Requirements: 5.1, 5.3
   */
  async recordEdit(
    draftId: string,
    editedBody: string,
    reviewedBy: string
  ): Promise<FeedbackHistory> {
    const draft = await this.draftRepo.findById(draftId);
    if (!draft) {
      throw new Error(`Draft not found: ${draftId}`);
    }

    const editDistance = this.calculateEditDistance(draft.body, editedBody);

    const feedbackData: CreateFeedbackData = {
      draftId,
      action: 'edited',
      originalResponse: draft.body,
      finalResponse: editedBody,
      editDistance,
      reviewedBy,
      reviewedAt: new Date()
    };

    return this.feedbackRepo.create(feedbackData);
  }

  /**
   * Record feedback when a draft is rejected
   * Requirements: 5.1, 5.3
   */
  async recordRejection(
    draftId: string,
    rejectionReason: string,
    reviewedBy: string
  ): Promise<FeedbackHistory> {
    const draft = await this.draftRepo.findById(draftId);
    if (!draft) {
      throw new Error(`Draft not found: ${draftId}`);
    }

    const feedbackData: CreateFeedbackData = {
      draftId,
      action: 'rejected',
      originalResponse: draft.body,
      rejectionReason,
      reviewedBy,
      reviewedAt: new Date()
    };

    return this.feedbackRepo.create(feedbackData);
  }

  /**
   * Get approval/rejection rates by category
   * Requirements: 5.1, 5.3
   */
  async getApprovalRatesByCategory(
    startDate?: Date,
    endDate?: Date
  ): Promise<CategoryApprovalRates[]> {
    // Get all feedback with associated email categories
    const feedbackList = await this.feedbackRepo.findAll();
    
    const categoryStats = new Map<EmailCategoryType, {
      total: number;
      approved: number;
      edited: number;
      rejected: number;
    }>();

    for (const feedback of feedbackList) {
      // Filter by date range if provided
      if (startDate && feedback.reviewedAt < startDate) continue;
      if (endDate && feedback.reviewedAt > endDate) continue;

      // Get the draft and associated email to find category
      const draft = await this.draftRepo.findById(feedback.draftId);
      if (!draft) continue;

      const email = await this.emailRepo.findById(draft.emailId);
      if (!email || !email.category) continue;

      const category = email.category;
      
      if (!categoryStats.has(category)) {
        categoryStats.set(category, {
          total: 0,
          approved: 0,
          edited: 0,
          rejected: 0
        });
      }

      const stats = categoryStats.get(category)!;
      stats.total++;
      
      if (feedback.action === 'approved') {
        stats.approved++;
      } else if (feedback.action === 'edited') {
        stats.edited++;
      } else if (feedback.action === 'rejected') {
        stats.rejected++;
      }
    }

    // Convert to array with approval rates
    const results: CategoryApprovalRates[] = [];
    for (const [category, stats] of categoryStats.entries()) {
      const approvalRate = stats.total > 0 
        ? (stats.approved + stats.edited) / stats.total 
        : 0;

      results.push({
        category,
        total: stats.total,
        approved: stats.approved,
        edited: stats.edited,
        rejected: stats.rejected,
        approvalRate
      });
    }

    return results;
  }

  /**
   * Calculate Levenshtein edit distance between two strings
   * Used to measure how much a draft was modified
   */
  private calculateEditDistance(str1: string, str2: string): number {
    const len1 = str1.length;
    const len2 = str2.length;
    const matrix: number[][] = [];

    // Initialize matrix
    for (let i = 0; i <= len1; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= len2; j++) {
      matrix[0][j] = j;
    }

    // Fill matrix
    for (let i = 1; i <= len1; i++) {
      for (let j = 1; j <= len2; j++) {
        if (str1[i - 1] === str2[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }

    return matrix[len1][len2];
  }

  // ============================================================================
  // LEARNING BATCH PROCESSOR (Task 7.2)
  // ============================================================================

  /**
   * Process unprocessed feedback to learn patterns and improve templates
   * Should be run as a scheduled job (daily)
   * Requirements: 5.1, 5.2
   */
  async processLearningBatch(): Promise<LearningReport> {
    const unprocessedFeedback = await this.feedbackRepo.findUnprocessedForLearning(1000);
    
    if (unprocessedFeedback.length === 0) {
      return {
        processedFeedbackCount: 0,
        identifiedPatterns: [],
        updatedTemplates: [],
        improvementMetrics: {
          approvalRateChange: 0,
          avgEditDistance: 0
        }
      };
    }

    // Analyze edit patterns
    const patterns = await this.analyzeEditPatterns(unprocessedFeedback);
    
    // Identify successful response patterns
    const successfulPatterns = await this.identifySuccessfulPatterns(unprocessedFeedback);
    
    // Update response templates based on learnings
    const updatedTemplates = await this.updateTemplatesFromLearnings(
      patterns,
      successfulPatterns
    );

    // Calculate improvement metrics
    const improvementMetrics = await this.calculateImprovementMetrics(unprocessedFeedback);

    // Mark feedback as processed
    const feedbackIds = unprocessedFeedback.map(f => f.id);
    await this.feedbackRepo.markManyAsProcessed(feedbackIds);

    return {
      processedFeedbackCount: unprocessedFeedback.length,
      identifiedPatterns: patterns,
      updatedTemplates,
      improvementMetrics
    };
  }

  /**
   * Analyze edit patterns to identify common corrections
   * Requirements: 5.1, 5.2
   */
  private async analyzeEditPatterns(
    feedbackList: FeedbackHistory[]
  ): Promise<EditPattern[]> {
    const patterns: EditPattern[] = [];
    const editedFeedback = feedbackList.filter(f => f.action === 'edited' && f.finalResponse);

    // Group by category
    const categoryGroups = new Map<EmailCategoryType, FeedbackHistory[]>();
    
    for (const feedback of editedFeedback) {
      const draft = await this.draftRepo.findById(feedback.draftId);
      if (!draft) continue;

      const email = await this.emailRepo.findById(draft.emailId);
      if (!email || !email.category) continue;

      if (!categoryGroups.has(email.category)) {
        categoryGroups.set(email.category, []);
      }
      categoryGroups.get(email.category)!.push(feedback);
    }

    // Analyze patterns for each category
    for (const [category, feedbacks] of categoryGroups.entries()) {
      // Find common phrases that were added
      const addedPhrases = this.findCommonAdditions(feedbacks);
      
      // Find common phrases that were removed
      const removedPhrases = this.findCommonRemovals(feedbacks);

      if (addedPhrases.length > 0 || removedPhrases.length > 0) {
        patterns.push({
          category,
          type: 'edit',
          frequency: feedbacks.length,
          commonAdditions: addedPhrases,
          commonRemovals: removedPhrases,
          avgEditDistance: feedbacks.reduce((sum, f) => sum + (f.editDistance || 0), 0) / feedbacks.length
        });
      }
    }

    return patterns;
  }

  /**
   * Identify successful response patterns from approved drafts
   * Requirements: 5.1, 5.2
   */
  private async identifySuccessfulPatterns(
    feedbackList: FeedbackHistory[]
  ): Promise<SuccessPattern[]> {
    const patterns: SuccessPattern[] = [];
    const approvedFeedback = feedbackList.filter(f => f.action === 'approved');

    // Group by category
    const categoryGroups = new Map<EmailCategoryType, FeedbackHistory[]>();
    
    for (const feedback of approvedFeedback) {
      const draft = await this.draftRepo.findById(feedback.draftId);
      if (!draft) continue;

      const email = await this.emailRepo.findById(draft.emailId);
      if (!email || !email.category) continue;

      if (!categoryGroups.has(email.category)) {
        categoryGroups.set(email.category, []);
      }
      categoryGroups.get(email.category)!.push(feedback);
    }

    // Identify patterns for each category
    for (const [category, feedbacks] of categoryGroups.entries()) {
      if (feedbacks.length < 5) continue; // Need minimum sample size

      // Extract common phrases from successful responses
      const commonPhrases = this.extractCommonPhrases(
        feedbacks.map(f => f.originalResponse)
      );

      patterns.push({
        category,
        sampleSize: feedbacks.length,
        commonPhrases,
        avgConfidence: await this.calculateAvgConfidence(feedbacks)
      });
    }

    return patterns;
  }

  /**
   * Update response templates based on learning patterns
   * Requirements: 5.1, 5.2
   */
  private async updateTemplatesFromLearnings(
    editPatterns: EditPattern[],
    successPatterns: SuccessPattern[]
  ): Promise<string[]> {
    const updatedTemplateIds: string[] = [];

    // Update templates based on edit patterns
    for (const pattern of editPatterns) {
      const templates = await this.templateRepo.findByCategory(pattern.category);
      
      for (const template of templates) {
        let updated = false;
        let newTemplate = template.template;

        // Add commonly added phrases
        for (const addition of pattern.commonAdditions) {
          if (!newTemplate.includes(addition) && addition.length > 20) {
            newTemplate += `\n\n${addition}`;
            updated = true;
          }
        }

        // Remove commonly removed phrases
        for (const removal of pattern.commonRemovals) {
          if (newTemplate.includes(removal) && removal.length > 20) {
            newTemplate = newTemplate.replace(removal, '');
            updated = true;
          }
        }

        if (updated) {
          await this.templateRepo.update(template.id, {
            template: newTemplate.trim()
          });
          updatedTemplateIds.push(template.id);
        }
      }
    }

    // Update templates based on successful patterns
    for (const pattern of successPatterns) {
      const templates = await this.templateRepo.findByCategory(pattern.category);
      
      // If no templates exist for this category, consider creating one from successful patterns
      if (templates.length === 0 && pattern.commonPhrases.length > 0) {
        // This could be extended to create new templates
        // For now, we just log the opportunity
        console.log(`Opportunity to create template for ${pattern.category} based on ${pattern.sampleSize} successful responses`);
      }
    }

    return updatedTemplateIds;
  }

  /**
   * Calculate improvement metrics from feedback
   */
  private async calculateImprovementMetrics(
    feedbackList: FeedbackHistory[]
  ): Promise<ImprovementMetrics> {
    const editedFeedback = feedbackList.filter(f => f.action === 'edited' && f.editDistance);
    
    const avgEditDistance = editedFeedback.length > 0
      ? editedFeedback.reduce((sum, f) => sum + (f.editDistance || 0), 0) / editedFeedback.length
      : 0;

    // Calculate approval rate change (compare to previous period)
    const approvedCount = feedbackList.filter(f => f.action === 'approved' || f.action === 'edited').length;
    const approvalRate = feedbackList.length > 0 ? approvedCount / feedbackList.length : 0;

    // Get previous period stats for comparison
    const stats = await this.feedbackRepo.getStats();
    const previousApprovalRate = stats.total > 0 
      ? (stats.approved + stats.edited) / stats.total 
      : 0;

    return {
      approvalRateChange: approvalRate - previousApprovalRate,
      avgEditDistance
    };
  }

  /**
   * Find common phrases that were added during edits
   */
  private findCommonAdditions(feedbacks: FeedbackHistory[]): string[] {
    const additions: Map<string, number> = new Map();

    for (const feedback of feedbacks) {
      if (!feedback.finalResponse) continue;

      // Simple approach: find sentences in final that aren't in original
      const originalSentences = new Set(feedback.originalResponse.split(/[.!?]+/).map(s => s.trim()));
      const finalSentences = feedback.finalResponse.split(/[.!?]+/).map(s => s.trim());

      for (const sentence of finalSentences) {
        if (sentence.length > 20 && !originalSentences.has(sentence)) {
          additions.set(sentence, (additions.get(sentence) || 0) + 1);
        }
      }
    }

    // Return phrases that appear in at least 30% of edits
    const threshold = Math.max(2, Math.floor(feedbacks.length * 0.3));
    return Array.from(additions.entries())
      .filter(([_, count]) => count >= threshold)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([phrase]) => phrase);
  }

  /**
   * Find common phrases that were removed during edits
   */
  private findCommonRemovals(feedbacks: FeedbackHistory[]): string[] {
    const removals: Map<string, number> = new Map();

    for (const feedback of feedbacks) {
      if (!feedback.finalResponse) continue;

      // Find sentences in original that aren't in final
      const originalSentences = feedback.originalResponse.split(/[.!?]+/).map(s => s.trim());
      const finalSentences = new Set(feedback.finalResponse.split(/[.!?]+/).map(s => s.trim()));

      for (const sentence of originalSentences) {
        if (sentence.length > 20 && !finalSentences.has(sentence)) {
          removals.set(sentence, (removals.get(sentence) || 0) + 1);
        }
      }
    }

    // Return phrases that appear in at least 30% of edits
    const threshold = Math.max(2, Math.floor(feedbacks.length * 0.3));
    return Array.from(removals.entries())
      .filter(([_, count]) => count >= threshold)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([phrase]) => phrase);
  }

  /**
   * Extract common phrases from a list of responses
   */
  private extractCommonPhrases(responses: string[]): string[] {
    const phrases: Map<string, number> = new Map();

    for (const response of responses) {
      const sentences = response.split(/[.!?]+/).map(s => s.trim());
      
      for (const sentence of sentences) {
        if (sentence.length > 20) {
          phrases.set(sentence, (phrases.get(sentence) || 0) + 1);
        }
      }
    }

    // Return phrases that appear in at least 40% of responses
    const threshold = Math.max(2, Math.floor(responses.length * 0.4));
    return Array.from(phrases.entries())
      .filter(([_, count]) => count >= threshold)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([phrase]) => phrase);
  }

  /**
   * Calculate average confidence from feedback list
   */
  private async calculateAvgConfidence(feedbacks: FeedbackHistory[]): Promise<number> {
    let totalConfidence = 0;
    let count = 0;

    for (const feedback of feedbacks) {
      const draft = await this.draftRepo.findById(feedback.draftId);
      if (draft && draft.confidence !== undefined) {
        totalConfidence += draft.confidence;
        count++;
      }
    }

    return count > 0 ? totalConfidence / count : 0;
  }

  // ============================================================================
  // AUTO-SEND ELIGIBILITY EVALUATION (Task 7.3)
  // ============================================================================

  /**
   * Evaluate if a category is eligible for auto-send
   * Checks if approval rate meets 95% threshold over 50 emails
   * Requirements: 5.4
   */
  async evaluateAutoSendEligibility(
    category: EmailCategoryType
  ): Promise<AutoSendEvaluation> {
    // Get all feedback for this category
    const allFeedback = await this.feedbackRepo.findAll();
    const categoryFeedback: FeedbackHistory[] = [];

    for (const feedback of allFeedback) {
      const draft = await this.draftRepo.findById(feedback.draftId);
      if (!draft) continue;

      const email = await this.emailRepo.findById(draft.emailId);
      if (email && email.category === category) {
        categoryFeedback.push(feedback);
      }
    }

    const sampleSize = categoryFeedback.length;

    // Need at least 50 samples
    if (sampleSize < 50) {
      return {
        category,
        eligible: false,
        approvalRate: 0,
        sampleSize,
        recommendation: `Insufficient data. Need at least 50 reviewed emails, currently have ${sampleSize}.`
      };
    }

    // Calculate approval rate (approved + edited = approved)
    const approvedCount = categoryFeedback.filter(
      f => f.action === 'approved' || f.action === 'edited'
    ).length;
    const approvalRate = approvedCount / sampleSize;

    // Check if meets 95% threshold
    const eligible = approvalRate >= 0.95;

    let recommendation: string;
    if (eligible) {
      recommendation = `Category "${category}" is eligible for auto-send with ${(approvalRate * 100).toFixed(1)}% approval rate over ${sampleSize} emails.`;
    } else {
      const needed = Math.ceil((0.95 * sampleSize) - approvedCount);
      recommendation = `Category "${category}" needs ${needed} more approvals to reach 95% threshold. Current rate: ${(approvalRate * 100).toFixed(1)}%.`;
    }

    return {
      category,
      eligible,
      approvalRate,
      sampleSize,
      recommendation
    };
  }

  /**
   * Evaluate all categories for auto-send eligibility
   * Requirements: 5.4
   */
  async evaluateAllCategoriesForAutoSend(): Promise<AutoSendEvaluation[]> {
    const categories: EmailCategoryType[] = [
      'event_inquiry',
      'booking_confirmation',
      'technical_question',
      'participant_query',
      'vendor_communication'
    ];

    const evaluations: AutoSendEvaluation[] = [];

    for (const category of categories) {
      const evaluation = await this.evaluateAutoSendEligibility(category);
      evaluations.push(evaluation);
    }

    return evaluations;
  }

  /**
   * Calculate approval rate for a specific category over recent emails
   * Requirements: 5.4
   */
  async calculateCategoryApprovalRate(
    category: EmailCategoryType,
    limit: number = 50
  ): Promise<{
    approvalRate: number;
    sampleSize: number;
    recentFeedback: FeedbackHistory[];
  }> {
    // Get recent feedback for this category
    const allFeedback = await this.feedbackRepo.findAll();
    const categoryFeedback: FeedbackHistory[] = [];

    for (const feedback of allFeedback) {
      const draft = await this.draftRepo.findById(feedback.draftId);
      if (!draft) continue;

      const email = await this.emailRepo.findById(draft.emailId);
      if (email && email.category === category) {
        categoryFeedback.push(feedback);
      }
    }

    // Sort by date and take most recent
    categoryFeedback.sort((a, b) => b.reviewedAt.getTime() - a.reviewedAt.getTime());
    const recentFeedback = categoryFeedback.slice(0, limit);

    const sampleSize = recentFeedback.length;
    const approvedCount = recentFeedback.filter(
      f => f.action === 'approved' || f.action === 'edited'
    ).length;
    const approvalRate = sampleSize > 0 ? approvedCount / sampleSize : 0;

    return {
      approvalRate,
      sampleSize,
      recentFeedback
    };
  }

  // ============================================================================
  // METRICS AND REPORTING (Task 7.4)
  // ============================================================================

  /**
   * Generate comprehensive metrics report for a time period
   * Requirements: 5.5
   */
  async generateMetricsReport(
    startDate: Date,
    endDate: Date
  ): Promise<MetricsReport> {
    // Get all emails in the time range
    const allEmails = await this.emailRepo.findAll();
    const periodEmails = allEmails.filter(
      e => e.receivedAt >= startDate && e.receivedAt <= endDate
    );

    // Get all feedback in the time range
    const allFeedback = await this.feedbackRepo.findAll();
    const periodFeedback = allFeedback.filter(
      f => f.reviewedAt >= startDate && f.reviewedAt <= endDate
    );

    // Get all drafts in the time range
    const allDrafts = await this.draftRepo.findAll();
    const periodDrafts = allDrafts.filter(
      d => d.generatedAt >= startDate && d.generatedAt <= endDate
    );

    // Calculate categorization metrics
    const categorization = await this.calculateCategorizationMetrics(periodEmails);

    // Calculate response metrics
    const responses = await this.calculateResponseMetrics(periodDrafts, periodFeedback);

    // Calculate time saved
    const timeSaved = this.calculateTimeSaved(periodDrafts, periodFeedback);

    return {
      timeRange: { startDate, endDate },
      totalEmailsProcessed: periodEmails.length,
      categorization,
      responses,
      timeSaved
    };
  }

  /**
   * Generate monthly performance report
   * Requirements: 5.5
   */
  async generateMonthlyReport(year: number, month: number): Promise<MetricsReport> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    return this.generateMetricsReport(startDate, endDate);
  }

  /**
   * Track improvement over time by comparing periods
   * Requirements: 5.5
   */
  async trackImprovement(
    currentPeriodStart: Date,
    currentPeriodEnd: Date,
    previousPeriodStart: Date,
    previousPeriodEnd: Date
  ): Promise<ImprovementTracking> {
    const currentReport = await this.generateMetricsReport(currentPeriodStart, currentPeriodEnd);
    const previousReport = await this.generateMetricsReport(previousPeriodStart, previousPeriodEnd);

    return {
      currentPeriod: currentReport,
      previousPeriod: previousReport,
      changes: {
        approvalRateChange: currentReport.responses.approvalRate - previousReport.responses.approvalRate,
        avgResponseTimeChange: currentReport.responses.avgResponseTime - previousReport.responses.avgResponseTime,
        timeSavedChange: currentReport.timeSaved.estimatedHours - previousReport.timeSaved.estimatedHours,
        emailVolumeChange: currentReport.totalEmailsProcessed - previousReport.totalEmailsProcessed
      }
    };
  }

  /**
   * Get real-time performance metrics
   * Requirements: 5.5
   */
  async getCurrentMetrics(): Promise<CurrentMetrics> {
    const draftStats = await this.draftRepo.getStats();
    const feedbackStats = await this.feedbackRepo.getStats();
    const categoryStats = await this.emailRepo.getStatsByCategory();

    const totalReviewed = feedbackStats.approved + feedbackStats.edited + feedbackStats.rejected;
    const approvalRate = totalReviewed > 0 
      ? (feedbackStats.approved + feedbackStats.edited) / totalReviewed 
      : 0;

    return {
      pendingDrafts: draftStats.pending,
      totalDraftsGenerated: draftStats.total,
      approvalRate,
      avgEditDistance: feedbackStats.avgEditDistance,
      autoSentCount: draftStats.autoSent,
      categoryBreakdown: categoryStats
    };
  }

  /**
   * Calculate categorization accuracy metrics
   */
  private async calculateCategorizationMetrics(
    emails: any[]
  ): Promise<CategorizationMetrics> {
    const categorizedEmails = emails.filter(e => e.category && e.category !== 'manual_review');
    const accuracy = emails.length > 0 ? categorizedEmails.length / emails.length : 0;

    const byCategory: Record<string, number> = {};
    for (const email of categorizedEmails) {
      byCategory[email.category] = (byCategory[email.category] || 0) + 1;
    }

    return {
      accuracy,
      byCategory
    };
  }

  /**
   * Calculate response generation metrics
   */
  private async calculateResponseMetrics(
    drafts: any[],
    feedback: FeedbackHistory[]
  ): Promise<ResponseMetrics> {
    const totalGenerated = drafts.length;
    const autoSentCount = drafts.filter(d => d.autoSent).length;

    // Calculate approval rate from feedback
    const approvedCount = feedback.filter(
      f => f.action === 'approved' || f.action === 'edited'
    ).length;
    const approvalRate = feedback.length > 0 ? approvedCount / feedback.length : 0;

    // Calculate average response time (time from email received to draft generated)
    let totalResponseTime = 0;
    let responseTimeCount = 0;

    for (const draft of drafts) {
      const email = await this.emailRepo.findById(draft.emailId);
      if (email) {
        const responseTime = draft.generatedAt.getTime() - email.receivedAt.getTime();
        totalResponseTime += responseTime;
        responseTimeCount++;
      }
    }

    const avgResponseTime = responseTimeCount > 0 
      ? totalResponseTime / responseTimeCount / 1000 // Convert to seconds
      : 0;

    return {
      totalGenerated,
      approvalRate,
      autoSentCount,
      avgResponseTime
    };
  }

  /**
   * Calculate time saved through automation
   * Assumes 5 minutes saved per approved/auto-sent email
   */
  private calculateTimeSaved(
    drafts: any[],
    feedback: FeedbackHistory[]
  ): TimeSavedMetrics {
    const autoSentCount = drafts.filter(d => d.autoSent).length;
    const approvedCount = feedback.filter(
      f => f.action === 'approved' || f.action === 'edited'
    ).length;

    const emailsAutomated = autoSentCount + approvedCount;
    
    // Estimate: 5 minutes saved per auto-sent, 3 minutes saved per approved draft
    const estimatedMinutes = (autoSentCount * 5) + (approvedCount * 3);
    const estimatedHours = estimatedMinutes / 60;

    return {
      estimatedHours,
      emailsAutomated
    };
  }
}

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface CategoryApprovalRates {
  category: EmailCategoryType;
  total: number;
  approved: number;
  edited: number;
  rejected: number;
  approvalRate: number;
}

export interface LearningReport {
  processedFeedbackCount: number;
  identifiedPatterns: EditPattern[];
  updatedTemplates: string[];
  improvementMetrics: ImprovementMetrics;
}

export interface EditPattern {
  category: EmailCategoryType;
  type: 'edit';
  frequency: number;
  commonAdditions: string[];
  commonRemovals: string[];
  avgEditDistance: number;
}

export interface SuccessPattern {
  category: EmailCategoryType;
  sampleSize: number;
  commonPhrases: string[];
  avgConfidence: number;
}

export interface ImprovementMetrics {
  approvalRateChange: number;
  avgEditDistance: number;
}

export interface AutoSendEvaluation {
  category: EmailCategoryType;
  eligible: boolean;
  approvalRate: number;
  sampleSize: number;
  recommendation: string;
}

export interface MetricsReport {
  timeRange: {
    startDate: Date;
    endDate: Date;
  };
  totalEmailsProcessed: number;
  categorization: CategorizationMetrics;
  responses: ResponseMetrics;
  timeSaved: TimeSavedMetrics;
}

export interface CategorizationMetrics {
  accuracy: number;
  byCategory: Record<string, number>;
}

export interface ResponseMetrics {
  totalGenerated: number;
  approvalRate: number;
  autoSentCount: number;
  avgResponseTime: number;
}

export interface TimeSavedMetrics {
  estimatedHours: number;
  emailsAutomated: number;
}

export interface ImprovementTracking {
  currentPeriod: MetricsReport;
  previousPeriod: MetricsReport;
  changes: {
    approvalRateChange: number;
    avgResponseTimeChange: number;
    timeSavedChange: number;
    emailVolumeChange: number;
  };
}

export interface CurrentMetrics {
  pendingDrafts: number;
  totalDraftsGenerated: number;
  approvalRate: number;
  avgEditDistance: number;
  autoSentCount: number;
  categoryBreakdown: Array<{ category: string; count: number }>;
}
