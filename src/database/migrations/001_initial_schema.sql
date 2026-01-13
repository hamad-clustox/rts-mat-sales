-- AI Email Automation Assistant - Initial Database Schema
-- Migration: 001_initial_schema
-- Description: Creates all core tables for email processing, response generation, and learning

-- ============================================================================
-- EMAILS TABLE
-- Stores all processed emails with categorization results
-- ============================================================================
CREATE TABLE IF NOT EXISTS emails (
  id VARCHAR(255) PRIMARY KEY,
  thread_id VARCHAR(255) NOT NULL,
  user_id VARCHAR(255) NOT NULL,
  from_address VARCHAR(255) NOT NULL,
  to_address VARCHAR(255) NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  received_at TIMESTAMP NOT NULL,
  processed_at TIMESTAMP,
  category VARCHAR(50),
  category_confidence DECIMAL(3,2),
  status VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for emails table
CREATE INDEX IF NOT EXISTS idx_emails_user_received ON emails(user_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_emails_category ON emails(category);
CREATE INDEX IF NOT EXISTS idx_emails_status ON emails(status);
CREATE INDEX IF NOT EXISTS idx_emails_thread ON emails(thread_id);

-- ============================================================================
-- DRAFT_RESPONSES TABLE
-- Stores AI-generated draft responses awaiting approval or auto-sent
-- ============================================================================
CREATE TABLE IF NOT EXISTS draft_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email_id VARCHAR(255) NOT NULL REFERENCES emails(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(50) NOT NULL,
  confidence DECIMAL(3,2),
  reviewed_by VARCHAR(255),
  reviewed_at TIMESTAMP,
  final_body TEXT,
  sent_message_id VARCHAR(255),
  auto_sent BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for draft_responses table
CREATE INDEX IF NOT EXISTS idx_draft_responses_email ON draft_responses(email_id);
CREATE INDEX IF NOT EXISTS idx_draft_responses_status ON draft_responses(status);
CREATE INDEX IF NOT EXISTS idx_draft_responses_reviewed ON draft_responses(reviewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_draft_responses_auto_sent ON draft_responses(auto_sent);

-- ============================================================================
-- RESPONSE_TEMPLATES TABLE
-- Stores reusable response templates with usage tracking
-- ============================================================================
CREATE TABLE IF NOT EXISTS response_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category VARCHAR(50) NOT NULL,
  template TEXT NOT NULL,
  variables JSONB,
  usage_count INTEGER DEFAULT 0,
  approval_count INTEGER DEFAULT 0,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for response_templates table
CREATE INDEX IF NOT EXISTS idx_response_templates_category ON response_templates(category);
CREATE INDEX IF NOT EXISTS idx_response_templates_active ON response_templates(active);

-- ============================================================================
-- FEEDBACK_HISTORY TABLE
-- Stores team feedback on draft responses for learning purposes
-- ============================================================================
CREATE TABLE IF NOT EXISTS feedback_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id UUID NOT NULL REFERENCES draft_responses(id) ON DELETE CASCADE,
  action VARCHAR(50) NOT NULL,
  original_response TEXT NOT NULL,
  final_response TEXT,
  edit_distance INTEGER,
  rejection_reason TEXT,
  reviewed_by VARCHAR(255) NOT NULL,
  reviewed_at TIMESTAMP NOT NULL,
  processed_for_learning BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for feedback_history table
CREATE INDEX IF NOT EXISTS idx_feedback_history_draft ON feedback_history(draft_id);
CREATE INDEX IF NOT EXISTS idx_feedback_history_learning ON feedback_history(processed_for_learning);
CREATE INDEX IF NOT EXISTS idx_feedback_history_action ON feedback_history(action);
CREATE INDEX IF NOT EXISTS idx_feedback_history_reviewed ON feedback_history(reviewed_at DESC);

-- ============================================================================
-- USER_PREFERENCES TABLE
-- Stores user-specific settings and OAuth tokens
-- ============================================================================
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id VARCHAR(255) PRIMARY KEY,
  auto_send_categories JSONB DEFAULT '[]'::jsonb,
  notification_settings JSONB,
  gmail_tokens JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT TIMESTAMPS
-- Automatically update the updated_at column on row modifications
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for each table
CREATE TRIGGER update_emails_updated_at
  BEFORE UPDATE ON emails
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_draft_responses_updated_at
  BEFORE UPDATE ON draft_responses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_response_templates_updated_at
  BEFORE UPDATE ON response_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_preferences_updated_at
  BEFORE UPDATE ON user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON TABLE emails IS 'Stores all processed emails with categorization results';
COMMENT ON TABLE draft_responses IS 'Stores AI-generated draft responses awaiting approval or auto-sent';
COMMENT ON TABLE response_templates IS 'Stores reusable response templates with usage tracking';
COMMENT ON TABLE feedback_history IS 'Stores team feedback on draft responses for learning purposes';
COMMENT ON TABLE user_preferences IS 'Stores user-specific settings and OAuth tokens';

COMMENT ON COLUMN emails.category_confidence IS 'Confidence score (0.00-1.00) for email categorization';
COMMENT ON COLUMN draft_responses.confidence IS 'Confidence score (0.00-1.00) for response quality';
COMMENT ON COLUMN draft_responses.auto_sent IS 'Whether the response was automatically sent without human review';
COMMENT ON COLUMN feedback_history.edit_distance IS 'Levenshtein distance between original and final response';
COMMENT ON COLUMN feedback_history.processed_for_learning IS 'Whether this feedback has been processed by the learning engine';
