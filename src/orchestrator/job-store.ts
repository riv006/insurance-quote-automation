import { JobStatus, QuoteResponse } from '../types/quote-result.js';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('job-store');

/**
 * In-memory store for tracking job status
 */
class JobStore {
  private jobs: Map<string, JobStatus> = new Map();

  /**
   * Create a new job
   */
  createJob(requestId: string, carriers: string[]): JobStatus {
    const now = new Date().toISOString();
    const carrierStatus: JobStatus['carriers'] = {};

    for (const carrier of carriers) {
      carrierStatus[carrier] = { status: 'pending' };
    }

    const job: JobStatus = {
      request_id: requestId,
      status: 'pending',
      created_at: now,
      updated_at: now,
      carriers: carrierStatus,
    };

    this.jobs.set(requestId, job);
    logger.info({ requestId, carriers }, 'Job created');

    return job;
  }

  /**
   * Get a job by ID
   */
  getJob(requestId: string): JobStatus | undefined {
    return this.jobs.get(requestId);
  }

  /**
   * Update job status to processing
   */
  startProcessing(requestId: string): void {
    const job = this.jobs.get(requestId);
    if (job) {
      job.status = 'processing';
      job.updated_at = new Date().toISOString();
      logger.debug({ requestId }, 'Job started processing');
    }
  }

  /**
   * Update a carrier's status within a job
   */
  updateCarrierStatus(
    requestId: string,
    carrier: string,
    status: 'pending' | 'processing' | 'completed' | 'failed'
  ): void {
    const job = this.jobs.get(requestId);
    if (job && job.carriers[carrier]) {
      const now = new Date().toISOString();
      job.carriers[carrier].status = status;
      job.updated_at = now;

      if (status === 'processing') {
        job.carriers[carrier].started_at = now;
      } else if (status === 'completed' || status === 'failed') {
        job.carriers[carrier].completed_at = now;
      }

      logger.debug({ requestId, carrier, status }, 'Carrier status updated');
    }
  }

  /**
   * Complete a job with results
   */
  completeJob(requestId: string, response: QuoteResponse): void {
    const job = this.jobs.get(requestId);
    if (job) {
      job.status = response.status === 'failed' ? 'failed' : 'completed';
      job.updated_at = new Date().toISOString();
      job.result = response;
      logger.info({ requestId, status: job.status }, 'Job completed');
    }
  }

  /**
   * Fail a job
   */
  failJob(requestId: string, error: string): void {
    const job = this.jobs.get(requestId);
    if (job) {
      job.status = 'failed';
      job.updated_at = new Date().toISOString();
      logger.error({ requestId, error }, 'Job failed');
    }
  }

  /**
   * Delete a job (for cleanup)
   */
  deleteJob(requestId: string): boolean {
    const deleted = this.jobs.delete(requestId);
    if (deleted) {
      logger.debug({ requestId }, 'Job deleted');
    }
    return deleted;
  }

  /**
   * Get all jobs (for debugging/admin)
   */
  getAllJobs(): JobStatus[] {
    return Array.from(this.jobs.values());
  }

  /**
   * Get count of jobs by status
   */
  getJobCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0,
    };

    for (const job of this.jobs.values()) {
      counts[job.status]++;
    }

    return counts;
  }

  /**
   * Clean up old jobs (older than maxAge in ms)
   */
  cleanupOldJobs(maxAgeMs: number = 3600000): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [requestId, job] of this.jobs.entries()) {
      const jobAge = now - new Date(job.updated_at).getTime();
      if (jobAge > maxAgeMs && (job.status === 'completed' || job.status === 'failed')) {
        this.jobs.delete(requestId);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.info({ cleaned }, 'Cleaned up old jobs');
    }

    return cleaned;
  }
}

// Singleton instance
export const jobStore = new JobStore();
