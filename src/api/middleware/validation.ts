import { FastifyRequest, FastifyReply } from 'fastify';
import { z, ZodError, ZodSchema } from 'zod';
import { createChildLogger } from '../../utils/logger.js';

const logger = createChildLogger('validation-middleware');

/**
 * Format Zod validation errors into a readable structure
 */
function formatZodErrors(error: ZodError): { field: string; message: string }[] {
  return error.errors.map(err => ({
    field: err.path.join('.'),
    message: err.message,
  }));
}

/**
 * Create a validation middleware for request body
 */
export function validateBody<T>(schema: ZodSchema<T>) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const validated = schema.parse(request.body);
      request.body = validated;
    } catch (error) {
      if (error instanceof ZodError) {
        logger.warn({ errors: error.errors }, 'Request validation failed');

        return reply.status(400).send({
          error: 'Validation Error',
          message: 'Request body validation failed',
          details: formatZodErrors(error),
        });
      }
      throw error;
    }
  };
}

/**
 * Create a validation middleware for query parameters
 */
export function validateQuery<T>(schema: ZodSchema<T>) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const validated = schema.parse(request.query);
      request.query = validated as typeof request.query;
    } catch (error) {
      if (error instanceof ZodError) {
        logger.warn({ errors: error.errors }, 'Query validation failed');

        return reply.status(400).send({
          error: 'Validation Error',
          message: 'Query parameter validation failed',
          details: formatZodErrors(error),
        });
      }
      throw error;
    }
  };
}

/**
 * Create a validation middleware for route parameters
 */
export function validateParams<T>(schema: ZodSchema<T>) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const validated = schema.parse(request.params);
      request.params = validated as typeof request.params;
    } catch (error) {
      if (error instanceof ZodError) {
        logger.warn({ errors: error.errors }, 'Params validation failed');

        return reply.status(400).send({
          error: 'Validation Error',
          message: 'Route parameter validation failed',
          details: formatZodErrors(error),
        });
      }
      throw error;
    }
  };
}
