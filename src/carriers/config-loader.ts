import { readFile, access, readdir } from 'fs/promises';
import { join } from 'path';
import { z } from 'zod';
import { CarrierConfig, FieldMapping, ActionMapping, NavigationPage, SelectOption } from '../types/carrier-config.js';
import { ConfigError } from '../utils/errors.js';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('config-loader');

const CONFIG_DIR = process.env.CONFIG_DIR || './configs';

// Zod schemas for validation
const SelectOptionSchema = z.object({
  value: z.string(),
  text: z.string(),
  schemaValue: z.string().optional(),
});

const FieldMappingSchema = z.object({
  selector: z.string(),
  selectorFallbacks: z.array(z.string()).optional(),
  elementType: z.enum(['input', 'select', 'textarea', 'radio', 'checkbox']),
  inputType: z.string().optional(),
  options: z.array(SelectOptionSchema).optional(),
  transform: z.enum(['date-dmy', 'date-mdy', 'date-ymd', 'currency', 'phone']).optional(),
  waitFor: z.string().optional(),
  delayAfter: z.number().optional(),
});

const ActionMappingSchema = z.object({
  selector: z.string(),
  selectorFallbacks: z.array(z.string()).optional(),
  waitFor: z.string().optional(),
  delayAfter: z.number().optional(),
});

const NavigationPageSchema = z.object({
  name: z.string(),
  urlPattern: z.string().optional(),
  indicator: z.string().optional(),
  fields: z.array(z.string()),
  submitAction: z.string().optional(),
});

const LoginConfigSchema = z.object({
  usernameSelector: z.string(),
  passwordSelector: z.string(),
  submitSelector: z.string(),
  successIndicator: z.string(),
});

const ResultExtractionSchema = z.object({
  premiumMonthly: z.string().optional(),
  premiumAnnual: z.string().optional(),
  quoteReference: z.string().optional(),
  productName: z.string().optional(),
  sumInsured: z.string().optional(),
  waitingPeriod: z.string().optional(),
  benefitPeriod: z.string().optional(),
  exclusions: z.string().optional(),
});

const CarrierConfigSchema = z.object({
  carrier: z.string(),
  carrierDisplayName: z.string(),
  portalUrl: z.string().url(),
  loginRequired: z.boolean(),
  login: LoginConfigSchema.optional(),
  mappings: z.record(z.string(), FieldMappingSchema),
  actions: z.object({
    submit: ActionMappingSchema,
    quoteResult: ActionMappingSchema,
    nextPage: ActionMappingSchema.optional(),
    calculateQuote: ActionMappingSchema.optional(),
  }),
  resultExtraction: ResultExtractionSchema,
  navigation: z.object({
    pages: z.array(NavigationPageSchema),
  }).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  version: z.string(),
});

// Cache for loaded configs
const configCache = new Map<string, CarrierConfig>();

/**
 * Load and validate a carrier config from JSON file
 */
export async function loadCarrierConfig(carrier: string): Promise<CarrierConfig> {
  const normalizedCarrier = carrier.toLowerCase().trim();

  // Check cache first
  const cached = configCache.get(normalizedCarrier);
  if (cached) {
    logger.debug({ carrier: normalizedCarrier }, 'Using cached config');
    return cached;
  }

  const configPath = join(CONFIG_DIR, `${normalizedCarrier}.json`);

  try {
    // Check file exists
    await access(configPath);
  } catch {
    throw new ConfigError(`Config file not found: ${configPath}`, normalizedCarrier);
  }

  try {
    const content = await readFile(configPath, 'utf-8');
    const rawConfig = JSON.parse(content);

    // Validate with Zod
    const config = CarrierConfigSchema.parse(rawConfig);

    // Validate login config if loginRequired
    if (config.loginRequired && !config.login) {
      throw new ConfigError('Login config required when loginRequired is true', normalizedCarrier);
    }

    // Cache the config
    configCache.set(normalizedCarrier, config);

    logger.info({ carrier: normalizedCarrier, version: config.version }, 'Loaded carrier config');
    return config;
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ConfigError(
        `Invalid config schema: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
        normalizedCarrier
      );
    }
    if (error instanceof SyntaxError) {
      throw new ConfigError(`Invalid JSON: ${error.message}`, normalizedCarrier);
    }
    if (error instanceof ConfigError) {
      throw error;
    }
    throw new ConfigError(`Failed to load config: ${error instanceof Error ? error.message : String(error)}`, normalizedCarrier);
  }
}

/**
 * List all available carrier configs
 */
export async function listCarrierConfigs(): Promise<string[]> {
  try {
    const files = await readdir(CONFIG_DIR);
    return files
      .filter(f => f.endsWith('.json'))
      .map(f => f.replace('.json', ''));
  } catch {
    return [];
  }
}

/**
 * Clear the config cache
 */
export function clearConfigCache(): void {
  configCache.clear();
  logger.debug('Config cache cleared');
}

/**
 * Check if a carrier config exists
 */
export async function carrierConfigExists(carrier: string): Promise<boolean> {
  const configPath = join(CONFIG_DIR, `${carrier.toLowerCase().trim()}.json`);
  try {
    await access(configPath);
    return true;
  } catch {
    return false;
  }
}

export { CarrierConfigSchema };
