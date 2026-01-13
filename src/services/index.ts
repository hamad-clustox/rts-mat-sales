/**
 * Services index
 * Exports all service classes for easy importing
 */

export { GmailAuthService } from './GmailAuthService';
export { GmailIntegrationService } from './GmailIntegrationService';
export { GmailPushNotificationService } from './GmailPushNotificationService';
export { EmailProcessorService } from './EmailProcessorService';
export { EmailCategorizationService } from './EmailCategorizationService';
export { GmailLabelService } from './GmailLabelService';
export { ResponseGeneratorService } from './ResponseGeneratorService';
export { ResponseTemplateService } from './ResponseTemplateService';
export { AutoSendService } from './AutoSendService';
export { LearningEngineService } from './LearningEngineService';

export type { AuthUrl, TokenExchangeResult } from './GmailAuthService';
export type {
  GmailQuery,
  EmailDraft,
  FetchEmailsResult,
  SendEmailResult,
  RateLimitConfig,
} from './GmailIntegrationService';
export type {
  PubSubMessage,
  GmailNotification,
  WatchResponse,
} from './GmailPushNotificationService';
export type {
  EmailProcessorConfig,
  ProcessEmailJob,
  FetchEmailsOptions,
  ProcessingMetrics,
} from './EmailProcessorService';
export type {
  CategorizationConfig,
  CategorizationResult,
} from './EmailCategorizationService';
export type { LabelMapping } from './GmailLabelService';
export type {
  HistoricalResponse,
  GenerateDraftOptions,
  ResponseGenerationResult,
} from './ResponseGeneratorService';
export type {
  TemplateStats,
  CreateTemplateInput,
  UpdateTemplateInput,
} from './ResponseTemplateService';
export type {
  AutoSendEligibility,
  AutoSendResult,
  AutoSendConfig,
} from './AutoSendService';
export type {
  CategoryApprovalRates,
  LearningReport,
  EditPattern,
  SuccessPattern,
  ImprovementMetrics,
  AutoSendEvaluation,
  MetricsReport,
  CategorizationMetrics,
  ResponseMetrics,
  TimeSavedMetrics,
  ImprovementTracking,
  CurrentMetrics,
} from './LearningEngineService';
