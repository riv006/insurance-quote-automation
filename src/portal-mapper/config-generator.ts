import { CarrierConfig, FieldMapping, ActionMapping, CapturedElement, StandardFieldName } from '../types/carrier-config.js';

interface CapturedData {
  url: string;
  title: string;
  timestamp: string;
  formElements: CapturedElement[];
  buttons: (CapturedElement & { text: string })[];
}

interface FieldMappingInput {
  capturedElement: CapturedElement;
  standardField: StandardFieldName;
  transform?: FieldMapping['transform'];
}

interface ActionMappingInput {
  capturedElement: CapturedElement & { text?: string };
  actionType: 'submit' | 'quoteResult' | 'nextPage' | 'calculateQuote';
}

/**
 * Generate a CarrierConfig from captured portal data
 */
export function generateCarrierConfig(
  carrier: string,
  displayName: string,
  capturedData: CapturedData,
  fieldMappings: FieldMappingInput[],
  actionMappings: ActionMappingInput[],
  options: {
    loginRequired?: boolean;
    loginSelectors?: {
      usernameSelector: string;
      passwordSelector: string;
      submitSelector: string;
      successIndicator: string;
    };
    resultSelectors?: {
      premiumMonthly?: string;
      premiumAnnual?: string;
      quoteReference?: string;
      productName?: string;
    };
  } = {}
): CarrierConfig {
  // Build field mappings
  const mappings: Record<string, FieldMapping> = {};

  for (const mapping of fieldMappings) {
    const { capturedElement, standardField, transform } = mapping;

    mappings[standardField] = {
      selector: capturedElement.cssSelector,
      selectorFallbacks: [capturedElement.xPath],
      elementType: capturedElement.elementType as FieldMapping['elementType'],
      inputType: capturedElement.inputType,
      options: capturedElement.options?.map(opt => ({
        value: opt.value,
        text: opt.text,
        schemaValue: opt.schemaValue,
      })),
      transform,
    };
  }

  // Build action mappings
  const actions: CarrierConfig['actions'] = {
    submit: { selector: '' },
    quoteResult: { selector: '' },
  };

  for (const actionMapping of actionMappings) {
    const { capturedElement, actionType } = actionMapping;

    const action: ActionMapping = {
      selector: capturedElement.cssSelector,
      selectorFallbacks: [capturedElement.xPath],
    };

    if (actionType === 'submit') {
      actions.submit = action;
    } else if (actionType === 'quoteResult') {
      actions.quoteResult = action;
    } else if (actionType === 'nextPage') {
      actions.nextPage = action;
    } else if (actionType === 'calculateQuote') {
      actions.calculateQuote = action;
    }
  }

  // Build result extraction
  const resultExtraction: CarrierConfig['resultExtraction'] = {};
  if (options.resultSelectors) {
    Object.assign(resultExtraction, options.resultSelectors);
  }

  const now = new Date().toISOString();

  const config: CarrierConfig = {
    carrier: carrier.toLowerCase(),
    carrierDisplayName: displayName,
    portalUrl: capturedData.url,
    loginRequired: options.loginRequired || false,
    login: options.loginSelectors,
    mappings,
    actions,
    resultExtraction,
    createdAt: now,
    updatedAt: now,
    version: '1.0.0',
  };

  return config;
}

/**
 * Suggest standard field mappings based on captured element labels
 */
export function suggestFieldMappings(
  capturedElements: CapturedElement[]
): { element: CapturedElement; suggestedField: StandardFieldName | null; confidence: number }[] {
  const suggestions: { element: CapturedElement; suggestedField: StandardFieldName | null; confidence: number }[] = [];

  const fieldPatterns: { field: StandardFieldName; patterns: RegExp[] }[] = [
    { field: 'first_name', patterns: [/first\s*name/i, /given\s*name/i, /forename/i] },
    { field: 'last_name', patterns: [/last\s*name/i, /surname/i, /family\s*name/i] },
    { field: 'date_of_birth', patterns: [/date\s*of\s*birth/i, /dob/i, /birth\s*date/i] },
    { field: 'email', patterns: [/email/i, /e-mail/i] },
    { field: 'phone', patterns: [/phone/i, /mobile/i, /contact\s*number/i, /telephone/i] },
    { field: 'street_address', patterns: [/street/i, /address\s*line/i, /address/i] },
    { field: 'city', patterns: [/city/i, /suburb/i, /town/i] },
    { field: 'state', patterns: [/state/i, /province/i, /region/i] },
    { field: 'postcode', patterns: [/post\s*code/i, /zip/i, /postal/i] },
    { field: 'gender', patterns: [/gender/i, /sex/i] },
    { field: 'title', patterns: [/title/i, /salutation/i] },
    { field: 'smoker_status', patterns: [/smok/i, /tobacco/i] },
    { field: 'occupation', patterns: [/occupation/i, /job\s*title/i, /profession/i] },
    { field: 'income', patterns: [/income/i, /salary/i, /earnings/i] },
    { field: 'height_cm', patterns: [/height/i] },
    { field: 'weight_kg', patterns: [/weight/i] },
    { field: 'sum_insured', patterns: [/sum\s*insured/i, /cover\s*amount/i, /benefit\s*amount/i] },
    { field: 'waiting_period', patterns: [/waiting\s*period/i, /wait\s*period/i] },
    { field: 'benefit_period', patterns: [/benefit\s*period/i, /cover\s*period/i] },
    { field: 'product_type', patterns: [/product/i, /cover\s*type/i, /insurance\s*type/i] },
  ];

  for (const element of capturedElements) {
    const searchText = [
      element.associatedLabel,
      element.placeholder,
      element.ariaLabel,
      element.name,
      element.id,
    ].filter(Boolean).join(' ').toLowerCase();

    let bestMatch: { field: StandardFieldName; confidence: number } | null = null;

    for (const { field, patterns } of fieldPatterns) {
      for (const pattern of patterns) {
        if (pattern.test(searchText)) {
          const confidence = patterns.indexOf(pattern) === 0 ? 0.9 : 0.7;
          if (!bestMatch || confidence > bestMatch.confidence) {
            bestMatch = { field, confidence };
          }
        }
      }
    }

    suggestions.push({
      element,
      suggestedField: bestMatch?.field || null,
      confidence: bestMatch?.confidence || 0,
    });
  }

  return suggestions;
}

/**
 * Suggest transform type based on field name and input type
 */
export function suggestTransform(
  fieldName: StandardFieldName,
  inputType?: string
): FieldMapping['transform'] | undefined {
  if (fieldName === 'date_of_birth') {
    // Default to DMY for Australian portals
    return 'date-dmy';
  }

  if (fieldName === 'income' || fieldName === 'sum_insured' || fieldName === 'monthly_benefit') {
    return 'currency';
  }

  if (fieldName === 'phone') {
    return 'phone';
  }

  return undefined;
}

/**
 * Export config to JSON string
 */
export function exportConfigToJson(config: CarrierConfig): string {
  return JSON.stringify(config, null, 2);
}
