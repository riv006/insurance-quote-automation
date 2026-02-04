/**
 * Browser-side capture script for extracting form elements
 * This script is injected into the target portal page via bookmarklet
 */

export const CAPTURE_SCRIPT = `
(function() {
  const STANDARD_FIELDS = [
    { key: 'title', label: 'Title', category: 'Personal' },
    { key: 'first_name', label: 'First Name', category: 'Personal' },
    { key: 'last_name', label: 'Last Name', category: 'Personal' },
    { key: 'date_of_birth', label: 'Date of Birth', category: 'Personal' },
    { key: 'gender', label: 'Gender', category: 'Personal' },
    { key: 'smoker_status', label: 'Smoker Status', category: 'Personal' },
    { key: 'email', label: 'Email', category: 'Contact' },
    { key: 'phone', label: 'Phone', category: 'Contact' },
    { key: 'street_address', label: 'Street Address', category: 'Contact' },
    { key: 'city', label: 'City', category: 'Contact' },
    { key: 'state', label: 'State', category: 'Contact' },
    { key: 'postcode', label: 'Postcode', category: 'Contact' },
    { key: 'country', label: 'Country', category: 'Contact' },
    { key: 'occupation', label: 'Occupation', category: 'Occupation' },
    { key: 'occupation_duties', label: 'Occupation Duties', category: 'Occupation' },
    { key: 'income', label: 'Annual Income', category: 'Occupation' },
    { key: 'employment_status', label: 'Employment Status', category: 'Occupation' },
    { key: 'height_cm', label: 'Height (cm)', category: 'Health' },
    { key: 'weight_kg', label: 'Weight (kg)', category: 'Health' },
    { key: 'product_type', label: 'Product Type', category: 'Coverage' },
    { key: 'sum_insured', label: 'Sum Insured', category: 'Coverage' },
    { key: 'monthly_benefit', label: 'Monthly Benefit', category: 'Coverage' },
    { key: 'waiting_period', label: 'Waiting Period', category: 'Coverage' },
    { key: 'benefit_period', label: 'Benefit Period', category: 'Coverage' },
    { key: 'premium_structure', label: 'Premium Structure', category: 'Coverage' },
  ];

  function generateCssSelector(element) {
    if (element.id) {
      return '#' + CSS.escape(element.id);
    }

    if (element.name) {
      const tag = element.tagName.toLowerCase();
      return tag + '[name="' + element.name + '"]';
    }

    // Build a path-based selector
    const path = [];
    let current = element;
    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();
      if (current.id) {
        selector = '#' + CSS.escape(current.id);
        path.unshift(selector);
        break;
      }
      if (current.className && typeof current.className === 'string') {
        const classes = current.className.split(' ').filter(c => c).slice(0, 2);
        if (classes.length > 0) {
          selector += '.' + classes.map(c => CSS.escape(c)).join('.');
        }
      }
      const parent = current.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(c => c.tagName === current.tagName);
        if (siblings.length > 1) {
          const index = siblings.indexOf(current) + 1;
          selector += ':nth-of-type(' + index + ')';
        }
      }
      path.unshift(selector);
      current = current.parentElement;
    }
    return path.join(' > ');
  }

  function generateXPath(element) {
    if (element.id) {
      return '//*[@id="' + element.id + '"]';
    }

    const path = [];
    let current = element;
    while (current && current.nodeType === Node.ELEMENT_NODE) {
      let index = 1;
      let sibling = current.previousElementSibling;
      while (sibling) {
        if (sibling.tagName === current.tagName) index++;
        sibling = sibling.previousElementSibling;
      }
      const tagName = current.tagName.toLowerCase();
      path.unshift(tagName + '[' + index + ']');
      current = current.parentElement;
    }
    return '/' + path.join('/');
  }

  function getAssociatedLabel(element) {
    // Check for label with for attribute
    if (element.id) {
      const label = document.querySelector('label[for="' + CSS.escape(element.id) + '"]');
      if (label) return label.textContent.trim();
    }

    // Check for parent label
    const parentLabel = element.closest('label');
    if (parentLabel) return parentLabel.textContent.trim();

    // Check for nearby label or text
    const parent = element.parentElement;
    if (parent) {
      const prevSibling = element.previousElementSibling;
      if (prevSibling && prevSibling.tagName === 'LABEL') {
        return prevSibling.textContent.trim();
      }
    }

    return null;
  }

  function getSelectOptions(element) {
    if (element.tagName !== 'SELECT') return null;
    return Array.from(element.options).map(opt => ({
      value: opt.value,
      text: opt.textContent.trim(),
    }));
  }

  function getRadioOptions(element) {
    if (element.type !== 'radio') return null;
    const name = element.name;
    if (!name) return null;
    const radios = document.querySelectorAll('input[type="radio"][name="' + name + '"]');
    return Array.from(radios).map(radio => ({
      value: radio.value,
      text: getAssociatedLabel(radio) || radio.value,
    }));
  }

  function getElementType(element) {
    const tag = element.tagName.toLowerCase();
    if (tag === 'select') return 'select';
    if (tag === 'textarea') return 'textarea';
    if (tag === 'input') {
      const type = element.type.toLowerCase();
      if (type === 'radio') return 'radio';
      if (type === 'checkbox') return 'checkbox';
      return 'input';
    }
    if (tag === 'button' || (tag === 'input' && element.type === 'submit')) return 'button';
    return 'input';
  }

  function captureElement(element) {
    const rect = element.getBoundingClientRect();
    const elementType = getElementType(element);

    return {
      cssSelector: generateCssSelector(element),
      xPath: generateXPath(element),
      id: element.id || undefined,
      name: element.name || undefined,
      className: element.className || undefined,
      placeholder: element.placeholder || undefined,
      ariaLabel: element.getAttribute('aria-label') || undefined,
      associatedLabel: getAssociatedLabel(element),
      elementType: elementType,
      inputType: element.type || undefined,
      options: getSelectOptions(element) || getRadioOptions(element),
      boundingBox: {
        x: rect.x + window.scrollX,
        y: rect.y + window.scrollY,
        width: rect.width,
        height: rect.height,
      },
    };
  }

  function captureAllFormElements() {
    const selectors = [
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"])',
      'select',
      'textarea',
    ];

    const elements = [];
    const seenNames = new Set();

    selectors.forEach(selector => {
      document.querySelectorAll(selector).forEach(el => {
        // Skip hidden or tiny elements
        const rect = el.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return;

        // Skip duplicate radio buttons (keep first)
        if (el.type === 'radio' && el.name) {
          if (seenNames.has(el.name)) return;
          seenNames.add(el.name);
        }

        elements.push(captureElement(el));
      });
    });

    return elements;
  }

  function captureButtons() {
    const buttons = [];
    const buttonSelectors = [
      'button[type="submit"]',
      'input[type="submit"]',
      'button:not([type])',
      'button[type="button"]',
      'a.btn',
      'a.button',
      '[role="button"]',
    ];

    buttonSelectors.forEach(selector => {
      document.querySelectorAll(selector).forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return;

        buttons.push({
          ...captureElement(el),
          elementType: 'button',
          text: el.textContent.trim(),
        });
      });
    });

    return buttons;
  }

  // Main capture function
  const captured = {
    url: window.location.href,
    title: document.title,
    timestamp: new Date().toISOString(),
    formElements: captureAllFormElements(),
    buttons: captureButtons(),
    standardFields: STANDARD_FIELDS,
  };

  // Store for later retrieval
  window.__portalMapperCapture = captured;

  // Output to console
  console.log('Portal Mapper Capture Complete');
  console.log('Form Elements:', captured.formElements.length);
  console.log('Buttons:', captured.buttons.length);
  console.log('Data stored in window.__portalMapperCapture');

  // Copy to clipboard if possible
  try {
    navigator.clipboard.writeText(JSON.stringify(captured, null, 2));
    console.log('Data copied to clipboard!');
  } catch (e) {
    console.log('Could not copy to clipboard. Access window.__portalMapperCapture');
  }

  return captured;
})();
`;

export function getCaptureScript(): string {
  return CAPTURE_SCRIPT;
}
