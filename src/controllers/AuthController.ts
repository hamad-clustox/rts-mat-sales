/**
 * Authentication Controller
 * Handles OAuth 2.0 flow endpoints for Gmail authentication
 */

import { Request, Response } from 'express';
import { GmailAuthService } from '../services/GmailAuthService';
import { UserPreferencesRepository } from '../models/repositories/UserPreferencesRepository';
import { config } from '../config/env';

export class AuthController {
  private authService: GmailAuthService;

  constructor() {
    const userPreferencesRepo = new UserPreferencesRepository();
    this.authService = new GmailAuthService(userPreferencesRepo);
  }

  /**
   * Initiate OAuth flow - redirect user to Google consent screen
   * GET /auth/gmail or GET /auth/login
   */
  initiateAuth = async (req: Request, res: Response): Promise<void> => {
    try {
      // In a real application, userId would come from session/JWT
      // For POC, we'll use a default demo user if not provided
      const userId = (req.query.userId as string) || config.app.userEmail;

      const { url } = this.authService.generateAuthUrl(userId);

      // Log the generated URL for debugging
      console.log('Generated OAuth URL:', url);
      console.log('Redirect URI in URL:', url.includes('redirect_uri') ? 'present' : 'missing');

      // Store state in session for verification (in production, use session storage)
      res.redirect(url);
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'AUTH_INITIATION_FAILED',
          message: error instanceof Error ? error.message : 'Failed to initiate authentication',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * OAuth callback - exchange code for tokens
   * GET /auth/callback
   */
  handleCallback = async (req: Request, res: Response): Promise<void> => {
    try {
      const code = req.query.code as string;
      const state = req.query.state as string;
      const error = req.query.error as string;

      // Handle user denial
      if (error) {
        res.status(400).json({
          error: {
            code: 'AUTH_DENIED',
            message: `Authentication failed: ${error}`,
            retryable: true,
            timestamp: new Date(),
          },
        });
        return;
      }

      if (!code || !state) {
        // Log what we actually received for debugging
        console.log('OAuth callback received:', {
          code: code ? 'present' : 'missing',
          state: state ? 'present' : 'missing',
          allParams: Object.keys(req.query),
          url: req.url
        });
        
        res.status(400).json({
          error: {
            code: 'INVALID_CALLBACK',
            message: `Missing code or state parameter. Received: code=${code ? 'yes' : 'no'}, state=${state ? 'yes' : 'no'}`,
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      // Exchange code for tokens
      const result = await this.authService.exchangeCodeForTokens(code, state);

      res.status(200).json({
        success: true,
        message: 'Authentication successful',
        userId: result.userId,
        expiresAt: result.tokens.expiresAt,
      });
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'TOKEN_EXCHANGE_FAILED',
          message: error instanceof Error ? error.message : 'Failed to exchange authorization code',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Check authentication status
   * GET /auth/status
   */
  checkStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      // For POC, use default demo user if not provided
      const userId = (req.query.userId as string) || config.app.userEmail;

      const isAuthenticated = await this.authService.isAuthenticated(userId);
      const tokens = isAuthenticated ? await this.authService.getStoredTokens(userId) : null;

      res.status(200).json({
        authenticated: isAuthenticated,
        userId: userId,
        expiresAt: tokens?.expiresAt || null,
        scopes: tokens?.scope || [],
      });
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'STATUS_CHECK_FAILED',
          message: error instanceof Error ? error.message : 'Failed to check authentication status',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };

  /**
   * Revoke Gmail access
   * POST /auth/revoke
   */
  revokeAccess = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.body.userId as string;

      if (!userId) {
        res.status(400).json({
          error: {
            code: 'MISSING_USER_ID',
            message: 'userId is required in request body',
            retryable: false,
            timestamp: new Date(),
          },
        });
        return;
      }

      await this.authService.revokeAccess(userId);

      res.status(200).json({
        success: true,
        message: 'Access revoked successfully',
        userId: userId,
      });
    } catch (error) {
      res.status(500).json({
        error: {
          code: 'REVOCATION_FAILED',
          message: error instanceof Error ? error.message : 'Failed to revoke access',
          retryable: true,
          timestamp: new Date(),
        },
      });
    }
  };
}
