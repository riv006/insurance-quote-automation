import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('credential-store');

export interface CarrierCredentials {
  username: string;
  password: string;
}

/**
 * In-memory credential storage with environment variable fallback.
 * Credentials can be provided per-request or loaded from environment variables.
 * Pattern: {CARRIER}_USERNAME, {CARRIER}_PASSWORD (e.g., ACME_USERNAME, ACME_PASSWORD)
 */
class CredentialStore {
  private requestCredentials: Map<string, CarrierCredentials> = new Map();

  /**
   * Set credentials from a quote request.
   * These take precedence over environment variables.
   */
  setRequestCredentials(credentials: Record<string, CarrierCredentials>): void {
    this.requestCredentials.clear();
    for (const [carrier, creds] of Object.entries(credentials)) {
      const normalizedCarrier = this.normalizeCarrierName(carrier);
      this.requestCredentials.set(normalizedCarrier, creds);
      logger.debug({ carrier: normalizedCarrier }, 'Stored request credentials');
    }
  }

  /**
   * Clear request-scoped credentials (call after request is processed)
   */
  clearRequestCredentials(): void {
    this.requestCredentials.clear();
    logger.debug('Cleared request credentials');
  }

  /**
   * Get credentials for a carrier.
   * Priority: 1) Request credentials 2) Environment variables
   */
  getCredentials(carrier: string): CarrierCredentials | null {
    const normalizedCarrier = this.normalizeCarrierName(carrier);

    // Check request credentials first
    const requestCreds = this.requestCredentials.get(normalizedCarrier);
    if (requestCreds) {
      logger.debug({ carrier: normalizedCarrier }, 'Using request credentials');
      return requestCreds;
    }

    // Fall back to environment variables
    const envPrefix = normalizedCarrier.toUpperCase().replace(/-/g, '_');
    const username = process.env[`${envPrefix}_USERNAME`];
    const password = process.env[`${envPrefix}_PASSWORD`];

    if (username && password) {
      logger.debug({ carrier: normalizedCarrier }, 'Using environment credentials');
      return { username, password };
    }

    logger.warn({ carrier: normalizedCarrier }, 'No credentials found');
    return null;
  }

  /**
   * Check if credentials exist for a carrier
   */
  hasCredentials(carrier: string): boolean {
    return this.getCredentials(carrier) !== null;
  }

  /**
   * Normalize carrier name for consistent lookups
   */
  private normalizeCarrierName(carrier: string): string {
    return carrier.toLowerCase().trim();
  }
}

// Singleton instance
export const credentialStore = new CredentialStore();
