import { z } from 'zod';

/**
 * Webhook Request Schema - Input data for quote requests
 */
export const AddressSchema = z.object({
  street: z.string(),
  city: z.string(),
  state: z.string(),
  postcode: z.string(),
  country: z.enum(['AU', 'NZ']),
});

export const ClientSchema = z.object({
  // Personal
  title: z.string().optional(),
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be ISO date format YYYY-MM-DD'),
  gender: z.enum(['male', 'female']),
  smoker_status: z.enum(['smoker', 'non-smoker']),

  // Contact
  email: z.string().email(),
  phone: z.string(),
  address: AddressSchema,

  // Occupation
  occupation: z.string(),
  occupation_duties: z.string().optional(),
  income: z.number().positive(),
  employment_status: z.string(),

  // Health
  height_cm: z.number().positive(),
  weight_kg: z.number().positive(),
});

export const CoverageSchema = z.object({
  product_type: z.enum(['life', 'tpd', 'income_protection', 'trauma']),
  sum_insured: z.number().positive().optional(),
  monthly_benefit: z.number().positive().optional(),
  waiting_period: z.number().optional(), // Days
  benefit_period: z.string().optional(), // '2 years', '5 years', 'to age 65'
  premium_structure: z.enum(['stepped', 'level']),
});

export const CredentialsSchema = z.record(
  z.string(),
  z.object({
    username: z.string(),
    password: z.string(),
  })
);

export const QuoteRequestSchema = z.object({
  request_id: z.string().min(1),
  callback_url: z.string().url(),
  credentials: CredentialsSchema.optional(),
  carriers: z.array(z.string()).min(1),
  client: ClientSchema,
  coverage: CoverageSchema,
});

// TypeScript types derived from Zod schemas
export type Address = z.infer<typeof AddressSchema>;
export type Client = z.infer<typeof ClientSchema>;
export type Coverage = z.infer<typeof CoverageSchema>;
export type Credentials = z.infer<typeof CredentialsSchema>;
export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;

/**
 * Flattened client data for easy field mapping
 */
export interface FlattenedClientData {
  title?: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: 'male' | 'female';
  smoker_status: 'smoker' | 'non-smoker';
  email: string;
  phone: string;
  street_address: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  occupation: string;
  occupation_duties?: string;
  income: number;
  employment_status: string;
  height_cm: number;
  weight_kg: number;
  product_type: string;
  sum_insured?: number;
  monthly_benefit?: number;
  waiting_period?: number;
  benefit_period?: string;
  premium_structure: string;
}

/**
 * Flatten nested client data for field mapping
 */
export function flattenClientData(request: QuoteRequest): FlattenedClientData {
  const { client, coverage } = request;
  return {
    title: client.title,
    first_name: client.first_name,
    last_name: client.last_name,
    date_of_birth: client.date_of_birth,
    gender: client.gender,
    smoker_status: client.smoker_status,
    email: client.email,
    phone: client.phone,
    street_address: client.address.street,
    city: client.address.city,
    state: client.address.state,
    postcode: client.address.postcode,
    country: client.address.country,
    occupation: client.occupation,
    occupation_duties: client.occupation_duties,
    income: client.income,
    employment_status: client.employment_status,
    height_cm: client.height_cm,
    weight_kg: client.weight_kg,
    product_type: coverage.product_type,
    sum_insured: coverage.sum_insured,
    monthly_benefit: coverage.monthly_benefit,
    waiting_period: coverage.waiting_period,
    benefit_period: coverage.benefit_period,
    premium_structure: coverage.premium_structure,
  };
}
