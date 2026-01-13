/**
 * Gmail OAuth 2.0 Authentication Service
 * Handles OAuth flow, token management, and authentication for Gmail API
 */

import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/env';
import { GmailTokens } from '../models/interfaces';
import { UserPreferencesRepository } from '../models/repositories/UserPreferencesRepository';

export interface AuthUrl {
  url: string;
  state: string;
}

export interface TokenExchangeResult {
  tokens: GmailTokens;
  userId: string;
}

export class GmailAuthService {
  private oauth2Client: OAuth2Client;
  private userPreferencesRepo: UserPreferencesRepository;

  // Gmail API scopes required for the application
  private readonly SCOPES = [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.modify',
    'https://www.googleapis.com/auth/gmail.labels',
  ];

  constructor(userPreferencesRepo: UserPreferencesRepository) {
    this.userPreferencesRepo = userPreferencesRepo;
    this.oauth2Client = new google.auth.OAuth2(
      config.gmail.clientId,
      config.gmail.clientSecret,
      config.gmail.redirectUri
    );
  }

  /**
   * Generate OAuth 2.0 authorization URL for user consent
   * @param userId - User identifier to associate with the auth session
   * @returns Authorization URL and state parameter
   */
  generateAuthUrl(userId: string): AuthUrl {
    const state = Buffer.from(JSON.stringify({ userId, timestamp: Date.now() })).toString('base64');

    const url = this.oauth2Client.generateAuthUrl({
      access_type: 'offline', // Request refresh token
      scope: this.SCOPES,
      state: state,
      prompt: 'consent', // Force consent screen to ensure refresh token
    });

    return { url, state };
  }

  /**
   * Exchange authorization code for access and refresh tokens
   * @param code - Authorization code from OAuth callback
   * @param state - State parameter to verify request authenticity
   * @returns Token information and user ID
   */
  async exchangeCodeForTokens(code: string, state: string): Promise<TokenExchangeResult> {
    try {
      // Verify and decode state parameter
      const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
      const userId = stateData.userId;

      if (!userId) {
        throw new Error('Invalid state parameter: missing userId');
      }

      // Exchange code for tokens
      const { tokens } = await this.oauth2Client.getToken(code);

      if (!tokens.access_token || !tokens.refresh_token) {
        throw new Error('Failed to obtain access or refresh token');
      }

      // Calculate token expiration time
      const expiresAt = new Date();
      if (tokens.expiry_date) {
        expiresAt.setTime(tokens.expiry_date);
      } else {
        // Default to 1 hour if not provided
        expiresAt.setTime(Date.now() + 3600 * 1000);
      }

      const gmailTokens: GmailTokens = {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: expiresAt,
        scope: tokens.scope?.split(' ') || this.SCOPES,
      };

      // Store tokens in database
      await this.storeTokens(userId, gmailTokens);

      return { tokens: gmailTokens, userId };
    } catch (error) {
      throw new Error(`Token exchange failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Store Gmail tokens in user preferences
   * @param userId - User identifier
   * @param tokens - Gmail OAuth tokens
   */
  private async storeTokens(userId: string, tokens: GmailTokens): Promise<void> {
    try {
      const preferences = await this.userPreferencesRepo.findByUserId(userId);

      if (preferences) {
        await this.userPreferencesRepo.updateGmailTokens(userId, tokens);
      } else {
        await this.userPreferencesRepo.create(userId);
        await this.userPreferencesRepo.updateGmailTokens(userId, tokens);
      }
    } catch (error) {
      throw new Error(`Failed to store tokens: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Retrieve stored tokens for a user
   * @param userId - User identifier
   * @returns Gmail tokens or null if not found
   */
  async getStoredTokens(userId: string): Promise<GmailTokens | null> {
    try {
      const preferences = await this.userPreferencesRepo.findByUserId(userId);
      return preferences?.gmailTokens || null;
    } catch (error) {
      throw new Error(`Failed to retrieve tokens: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get authenticated OAuth2 client for a user
   * Automatically refreshes tokens if expired
   * @param userId - User identifier
   * @returns Authenticated OAuth2Client
   */
  async getAuthenticatedClient(userId: string): Promise<OAuth2Client> {
    const tokens = await this.getStoredTokens(userId);

    if (!tokens) {
      throw new Error(`No tokens found for user ${userId}. User needs to authenticate.`);
    }

    // Create new client instance for this user
    const client = new google.auth.OAuth2(
      config.gmail.clientId,
      config.gmail.clientSecret,
      config.gmail.redirectUri
    );

    // Set credentials
    // Convert expiresAt to Date if it's a string (from database)
    const expiresAt = typeof tokens.expiresAt === 'string' 
      ? new Date(tokens.expiresAt) 
      : tokens.expiresAt;
    
    client.setCredentials({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      expiry_date: expiresAt.getTime(),
      scope: tokens.scope.join(' '),
    });

    // Check if token needs refresh
    if (this.isTokenExpired(tokens)) {
      await this.refreshAccessToken(userId, client);
    }

    return client;
  }

  /**
   * Check if access token is expired or about to expire
   * @param tokens - Gmail tokens
   * @returns True if token is expired or expires within 5 minutes
   */
  private isTokenExpired(tokens: GmailTokens): boolean {
    const now = Date.now();
    // Convert expiresAt to Date if it's a string (from database)
    const expiresAt = typeof tokens.expiresAt === 'string' 
      ? new Date(tokens.expiresAt) 
      : tokens.expiresAt;
    const expiryTime = expiresAt.getTime();
    const bufferTime = 5 * 60 * 1000; // 5 minutes buffer

    return now >= (expiryTime - bufferTime);
  }

  /**
   * Refresh access token using refresh token
   * @param userId - User identifier
   * @param client - OAuth2Client with refresh token set
   */
  private async refreshAccessToken(userId: string, client: OAuth2Client): Promise<void> {
    try {
      const { credentials } = await client.refreshAccessToken();

      if (!credentials.access_token) {
        throw new Error('Failed to refresh access token');
      }

      const expiresAt = new Date();
      if (credentials.expiry_date) {
        expiresAt.setTime(credentials.expiry_date);
      } else {
        expiresAt.setTime(Date.now() + 3600 * 1000);
      }

      const updatedTokens: GmailTokens = {
        accessToken: credentials.access_token,
        refreshToken: credentials.refresh_token || (await this.getStoredTokens(userId))!.refreshToken,
        expiresAt: expiresAt,
        scope: credentials.scope?.split(' ') || this.SCOPES,
      };

      await this.storeTokens(userId, updatedTokens);

      // Update client credentials
      client.setCredentials(credentials);
    } catch (error) {
      throw new Error(`Token refresh failed: ${error instanceof Error ? error.message : 'Unknown error'}. User may need to re-authenticate.`);
    }
  }

  /**
   * Revoke user's Gmail access and remove stored tokens
   * @param userId - User identifier
   */
  async revokeAccess(userId: string): Promise<void> {
    try {
      const tokens = await this.getStoredTokens(userId);

      if (tokens) {
        // Revoke token with Google
        const client = new google.auth.OAuth2(
          config.gmail.clientId,
          config.gmail.clientSecret,
          config.gmail.redirectUri
        );
        client.setCredentials({ access_token: tokens.accessToken });

        try {
          await client.revokeCredentials();
        } catch (error) {
          // Continue even if revocation fails (token might already be invalid)
          console.warn(`Token revocation warning: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }

        // Remove tokens from database (set to null)
        await this.userPreferencesRepo.updateGmailTokens(userId, null as any);
      }
    } catch (error) {
      throw new Error(`Failed to revoke access: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Check if user has valid authentication
   * @param userId - User identifier
   * @returns True if user has valid tokens
   */
  async isAuthenticated(userId: string): Promise<boolean> {
    try {
      const tokens = await this.getStoredTokens(userId);
      return tokens !== null && tokens.refreshToken !== undefined;
    } catch (error) {
      return false;
    }
  }

  /**
   * Handle authentication errors and determine if re-authentication is needed
   * @param error - Error from Gmail API call
   * @returns True if user needs to re-authenticate
   */
  handleAuthError(error: any): boolean {
    const authErrorCodes = [401, 403];
    const authErrorMessages = ['invalid_grant', 'invalid_token', 'Token has been expired or revoked'];

    if (error.code && authErrorCodes.includes(error.code)) {
      return true;
    }

    if (error.message) {
      const message = error.message.toLowerCase();
      return authErrorMessages.some(msg => message.includes(msg.toLowerCase()));
    }

    return false;
  }
}
