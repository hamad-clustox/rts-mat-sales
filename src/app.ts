import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import { config } from './config/env';
import { AuthController } from './controllers/AuthController';
import { WebhookController } from './controllers/WebhookController';
import { DraftController } from './controllers/DraftController';
import { MetricsController } from './controllers/MetricsController';
import { EmailController } from './controllers/EmailController';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestLogger, performanceMonitor } from './middleware/requestLogger';

const app: Application = express();

// Disable strict routing to prevent trailing slash redirects that break CORS
app.set('strict routing', false);

// Initialize controllers
const authController = new AuthController();
const webhookController = new WebhookController(
  process.env.GMAIL_PUBSUB_TOPIC || 'projects/your-project/topics/gmail-push'
);
const draftController = new DraftController();
const metricsController = new MetricsController();
const emailController = new EmailController();

// CORS configuration - must be before other middleware
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization'],
  preflightContinue: false,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

// Additional CORS middleware to ensure headers are always set (even on error responses)
app.use((req: Request, res: Response, next: () => void): void => {
  const origin = req.headers.origin;
  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
  
  // Set CORS headers if origin matches
  if (origin === allowedOrigin || origin === 'http://localhost:5173') {
    res.setHeader('Access-Control-Allow-Origin', origin || allowedOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  }
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  
  next();
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Performance monitoring
app.use(performanceMonitor);

// Request logging
app.use(requestLogger);

// Health check endpoint
app.get('/health', (_req: Request, res: Response): void => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: config.server.nodeEnv,
  });
});

// API routes placeholder
app.get('/api', (_req: Request, res: Response): void => {
  res.json({
    message: 'AI Email Automation Assistant API',
    version: '1.0.0',
  });
});

// Authentication routes
app.get('/auth/gmail', authController.initiateAuth);
app.get('/auth/login', authController.initiateAuth); // Alias for convenience
app.get('/auth/callback', authController.handleCallback);
app.get('/auth/status', authController.checkStatus);
app.post('/auth/revoke', authController.revokeAccess);

// Webhook routes
app.post('/webhook/gmail', webhookController.handleGmailNotification);
app.post('/webhook/setup', webhookController.setupNotifications);
app.post('/webhook/stop', webhookController.stopNotifications);

// Email fetching and processing routes
app.post('/api/emails/fetch', emailController.fetchEmails);
app.get('/api/emails/queue-stats', emailController.getQueueStats);

// Draft approval workflow routes
app.get('/api/drafts', draftController.getDrafts);
app.post('/api/drafts/:id/approve', draftController.approveDraft);
app.put('/api/drafts/:id/edit', draftController.editDraft);
app.post('/api/drafts/:id/reject', draftController.rejectDraft);
app.post('/api/drafts/bulk-approve', draftController.bulkApproveDrafts);

// Metrics routes
app.get('/api/metrics', metricsController.getMetrics.bind(metricsController));
app.get('/api/metrics/category-breakdown', metricsController.getCategoryBreakdown.bind(metricsController));
app.get('/api/metrics/report', metricsController.generateReport.bind(metricsController));

// 404 handler - must be after all routes
app.use(notFoundHandler);

// Global error handler - must be last
app.use(errorHandler);

export default app;
