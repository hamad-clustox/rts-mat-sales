import dotenv from 'dotenv';

dotenv.config();

interface Config {
  server: {
    port: number;
    nodeEnv: string;
  };
  database: {
    host: string;
    port: number;
    name: string;
    user: string;
    password: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
  };
  gmail: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
  openai: {
    apiKey: string;
    model: string;
  };
  app: {
    categorizationThreshold: number;
    autoSendApprovalThreshold: number;
    autoSendSampleSize: number;
    userEmail: string;
  };
}

export const config: Config = {
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
  },
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'email_assistant',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  gmail: {
    clientId: process.env.GMAIL_CLIENT_ID || '',
    clientSecret: process.env.GMAIL_CLIENT_SECRET || '',
    redirectUri: process.env.GMAIL_REDIRECT_URI || 'http://localhost:3000/auth/callback',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4',
  },
  app: {
    categorizationThreshold: parseFloat(process.env.CATEGORIZATION_CONFIDENCE_THRESHOLD || '0.8'),
    autoSendApprovalThreshold: parseFloat(process.env.AUTO_SEND_APPROVAL_THRESHOLD || '0.95'),
    autoSendSampleSize: parseInt(process.env.AUTO_SEND_SAMPLE_SIZE || '50', 10),
    userEmail: process.env.USER_EMAIL || process.env.DEMO_USER_EMAIL || 'demo@rts-events.com',
  },
};
