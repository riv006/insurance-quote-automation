/**
 * Custom error classes for the automation system
 */

export class AutomationError extends Error {
  constructor(
    message: string,
    public readonly carrier: string,
    public readonly errorType: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AutomationError';
  }
}

export class LoginError extends AutomationError {
  constructor(carrier: string, message: string, details?: Record<string, unknown>) {
    super(message, carrier, 'login_failed', details);
    this.name = 'LoginError';
  }
}

export class NavigationError extends AutomationError {
  constructor(carrier: string, message: string, details?: Record<string, unknown>) {
    super(message, carrier, 'navigation_failed', details);
    this.name = 'NavigationError';
  }
}

export class SelectorError extends AutomationError {
  constructor(carrier: string, selector: string, details?: Record<string, unknown>) {
    super(`Selector not found: ${selector}`, carrier, 'selector_not_found', { selector, ...details });
    this.name = 'SelectorError';
  }
}

export class TimeoutError extends AutomationError {
  constructor(carrier: string, message: string, details?: Record<string, unknown>) {
    super(message, carrier, 'timeout', details);
    this.name = 'TimeoutError';
  }
}

export class ValidationError extends AutomationError {
  constructor(carrier: string, message: string, details?: Record<string, unknown>) {
    super(message, carrier, 'validation_error', details);
    this.name = 'ValidationError';
  }
}

export class ConfigError extends Error {
  constructor(
    message: string,
    public readonly carrier: string
  ) {
    super(message);
    this.name = 'ConfigError';
  }
}

export function toQuoteError(error: unknown, carrier: string) {
  if (error instanceof AutomationError) {
    return {
      carrier,
      error_type: error.errorType as 'login_failed' | 'navigation_failed' | 'timeout' | 'selector_not_found' | 'validation_error' | 'unknown',
      message: error.message,
      stack: error.stack,
    };
  }

  if (error instanceof Error) {
    return {
      carrier,
      error_type: 'unknown' as const,
      message: error.message,
      stack: error.stack,
    };
  }

  return {
    carrier,
    error_type: 'unknown' as const,
    message: String(error),
  };
}
