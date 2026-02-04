import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { QuoteRequestSchema } from '../../types/client-data.js';
import { processQuoteRequestAsync, getQuoteStatus } from '../../orchestrator/index.js';
import { carrierConfigExists } from '../../carriers/index.js';
import { validateBody, validateParams } from '../middleware/validation.js';
import { createChildLogger } from '../../utils/logger.js';

const logger = createChildLogger('quotes-routes');

const ParamsSchema = z.object({
  id: z.string().min(1),
});

type ParamsType = z.infer<typeof ParamsSchema>;

/**
 * Register quote routes
 */
export async function quotesRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * POST /quotes - Submit a new quote request
   * Returns 202 Accepted with request_id
   */
  fastify.post(
    '/quotes',
    {
      preHandler: [validateBody(QuoteRequestSchema)],
    },
    async (
      request: FastifyRequest<{ Body: z.infer<typeof QuoteRequestSchema> }>,
      reply: FastifyReply
    ) => {
      const quoteRequest = request.body;
      const { request_id, carriers } = quoteRequest;

      logger.info({ requestId: request_id, carriers }, 'Received quote request');

      // Validate that carrier configs exist
      const missingConfigs: string[] = [];
      for (const carrier of carriers) {
        const exists = await carrierConfigExists(carrier);
        if (!exists) {
          missingConfigs.push(carrier);
        }
      }

      if (missingConfigs.length > 0) {
        return reply.status(400).send({
          error: 'Configuration Error',
          message: `Missing carrier configurations: ${missingConfigs.join(', ')}`,
          details: { missingCarriers: missingConfigs },
        });
      }

      // Start processing asynchronously
      processQuoteRequestAsync(quoteRequest);

      // Return 202 Accepted immediately
      return reply.status(202).send({
        request_id,
        status: 'pending',
        message: 'Quote request accepted and processing',
        status_url: `/quotes/${request_id}`,
      });
    }
  );

  /**
   * GET /quotes/:id - Get quote request status
   */
  fastify.get(
    '/quotes/:id',
    {
      preHandler: [validateParams(ParamsSchema)],
    },
    async (
      request: FastifyRequest<{ Params: ParamsType }>,
      reply: FastifyReply
    ) => {
      const { id } = request.params;

      const status = getQuoteStatus(id);

      if (!status) {
        return reply.status(404).send({
          error: 'Not Found',
          message: `Quote request ${id} not found`,
        });
      }

      return reply.send(status);
    }
  );
}
