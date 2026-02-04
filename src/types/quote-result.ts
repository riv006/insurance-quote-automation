/**
 * Quote Result Types - Output from carrier automation
 */

export interface Premium {
  monthly: number;
  annual: number;
  frequency: string;
}

export interface CoverageDetails {
  product: string;
  sum_insured: number;
  waiting_period?: string;
  benefit_period?: string;
  exclusions?: string[];
}

export interface CarrierQuote {
  carrier: string;
  carrier_display_name: string;
  status: 'success' | 'failed';
  quote_reference?: string;
  premium?: Premium;
  coverage_details?: CoverageDetails;
  screenshot_url?: string;
  raw_data?: Record<string, unknown>;
  error?: string;
  duration_ms?: number;
}

export interface QuoteError {
  carrier: string;
  error_type: 'login_failed' | 'navigation_failed' | 'timeout' | 'selector_not_found' | 'validation_error' | 'unknown';
  message: string;
  stack?: string;
}

export interface QuoteResponse {
  request_id: string;
  status: 'completed' | 'partial' | 'failed';
  completed_at: string;
  quotes: CarrierQuote[];
  errors: QuoteError[];
  total_duration_ms: number;
}

export interface JobStatus {
  request_id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
  carriers: {
    [carrier: string]: {
      status: 'pending' | 'processing' | 'completed' | 'failed';
      started_at?: string;
      completed_at?: string;
    };
  };
  result?: QuoteResponse;
}
