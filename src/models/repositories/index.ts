/**
 * Repository exports
 * Provides centralized access to all repository classes
 */

import { EmailRepository } from './EmailRepository';
import { DraftResponseRepository } from './DraftResponseRepository';
import { ResponseTemplateRepository } from './ResponseTemplateRepository';
import { FeedbackHistoryRepository } from './FeedbackHistoryRepository';
import { UserPreferencesRepository } from './UserPreferencesRepository';

export { BaseRepository } from './BaseRepository';
export { EmailRepository } from './EmailRepository';
export { DraftResponseRepository } from './DraftResponseRepository';
export { ResponseTemplateRepository } from './ResponseTemplateRepository';
export { FeedbackHistoryRepository } from './FeedbackHistoryRepository';
export { UserPreferencesRepository } from './UserPreferencesRepository';

// Create singleton instances for convenience
export const emailRepository = new EmailRepository();
export const draftResponseRepository = new DraftResponseRepository();
export const responseTemplateRepository = new ResponseTemplateRepository();
export const feedbackHistoryRepository = new FeedbackHistoryRepository();
export const userPreferencesRepository = new UserPreferencesRepository();
