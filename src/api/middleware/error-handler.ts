import { FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { AutomationError, ConfigError } from '../../utils/errors.js';
import { createChildLogger } from '../../utils/logger.js';

const logger = createChildLogger('error-handler');

interface ErrorResponse {
  error: string;
  message: string;
  statusCode: number;
  details?: unknown;
  requestId?: string;
}

/**
 * Global error handler for Fastify
 */
export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
): void {
  const requestId = request.headers['x-request-id'] as string | undefined;

  // Log the error
  logger.error({
    error: {
      name: error.name,
      message: error.message,
      code: error.code,
      stack: error.stack,
    },
    requestId,
    method: request.method,
    url: request.url,
  }, 'Request error');

  let response: ErrorResponse;

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    response = {
      error: 'Validation Error',
      message: 'Request validation failed',
      statusCode: 400,
      details: error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      })),
      requestId,
    };
    reply.status(400).send(response);
    return;
  }

  // Handle automation errors
  if (error instanceof AutomationError) {
    response = {
      error: error.name,
      message: error.message,
      statusCode: 500,
      details: {
        carrier: error.carrier,
        errorType: error.errorType,
        ...error.details,
      },
      requestId,
    };
    reply.status(500).send(response);
    return;
  }

  // Handle config errors
  if (error instanceof ConfigError) {
    response = {
      error: 'Configuration Error',
      message: error.message,
      statusCode: 400,
      details: {
        carrier: error.carrier,
      },
      requestId,
    };
    reply.status(400).send(response);
    return;
  }

  // Handle Fastify validation errors
  if (error.validation) {
    response = {
      error: 'Validation Error',
      message: error.message,
      statusCode: 400,
      details: error.validation,
      requestId,
    };
    reply.status(400).send(response);
    return;
  }

  // Handle not found errors
  if (error.statusCode === 404) {
    response = {
      error: 'Not Found',
      message: error.message || 'Resource not found',
      statusCode: 404,
      requestId,
    };
    reply.status(404).send(response);
    return;
  }

  // Handle rate limiting
  if (error.statusCode === 429) {
    response = {
      error: 'Too Many Requests',
      message: error.message || 'Rate limit exceeded',
      statusCode: 429,
      requestId,
    };
    reply.status(429).send(response);
    return;
  }

  // Default server error
  const statusCode = error.statusCode || 500;
  response = {
    error: statusCode >= 500 ? 'Internal Server Error' : 'Error',
    message: statusCode >= 500 ? 'An unexpected error occurred' : error.message,
    statusCode,
    requestId,
  };

  reply.status(statusCode).send(response);
}

/**
 * Not found handler for undefined routes
 */
export function notFoundHandler(
  request: FastifyRequest,
  reply: FastifyReply
): void {
  logger.warn({ method: request.method, url: request.url }, 'Route not found');

  reply.status(404).send({
    error: 'Not Found',
    message: `Route ${request.method} ${request.url} not found`,
    statusCode: 404,
  });
}
