import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { browserManager } from '../../browser/index.js';
import { jobStore } from '../../orchestrator/index.js';
import { listCarrierConfigs } from '../../carriers/index.js';

// Read version from package.json at build time
const VERSION = process.env.npm_package_version || '1.0.0';

interface HealthResponse {
  status: 'ok' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  uptime: number;
  details?: {
    browser: {
      active: boolean;
      contexts: number;
    };
    jobs: Record<string, number>;
    carriers: string[];
  };
}

/**
 * Register health check routes
 */
export async function healthRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * GET /health - Basic health check
   */
  fastify.get('/health', async (request: FastifyRequest, reply: FastifyReply) => {
    const response: HealthResponse = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: VERSION,
      uptime: process.uptime(),
    };

    return reply.send(response);
  });

  /**
   * GET /health/detailed - Detailed health check with system info
   */
  fastify.get('/health/detailed', async (request: FastifyRequest, reply: FastifyReply) => {
    const carriers = await listCarrierConfigs();
    const jobCounts = jobStore.getJobCounts();

    const response: HealthResponse = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: VERSION,
      uptime: process.uptime(),
      details: {
        browser: {
          active: browserManager.isActive(),
          contexts: browserManager.getActiveContextCount(),
        },
        jobs: jobCounts,
        carriers,
      },
    };

    // Check for degraded status
    const processingJobs = jobCounts.processing || 0;
    if (processingJobs > 10) {
      response.status = 'degraded';
    }

    return reply.send(response);
  });

  /**
   * GET /ready - Readiness probe
   */
  fastify.get('/ready', async (request: FastifyRequest, reply: FastifyReply) => {
    // Check if we have any carrier configs
    const carriers = await listCarrierConfigs();

    if (carriers.length === 0) {
      return reply.status(503).send({
        status: 'not_ready',
        message: 'No carrier configurations available',
      });
    }

    return reply.send({
      status: 'ready',
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * GET /live - Liveness probe
   */
  fastify.get('/live', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({
      status: 'alive',
      timestamp: new Date().toISOString(),
    });
  });
}
