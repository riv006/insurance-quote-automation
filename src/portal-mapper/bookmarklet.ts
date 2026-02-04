import { getCaptureScript } from './capture-script.js';

/**
 * Generate a bookmarklet URL from the capture script
 */
export function generateBookmarklet(): string {
  const script = getCaptureScript();
  // Minify and encode for bookmarklet use
  const minified = script
    .replace(/\s+/g, ' ')
    .replace(/\n/g, '')
    .trim();

  return `javascript:${encodeURIComponent(minified)}`;
}

/**
 * Generate an HTML page with the bookmarklet for easy installation
 */
export function generateBookmarkletPage(): string {
  const bookmarkletUrl = generateBookmarklet();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Portal Mapper Bookmarklet</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px 20px;
      background: #f5f5f5;
    }
    h1 { color: #333; }
    .bookmarklet {
      display: inline-block;
      padding: 15px 30px;
      background: #007bff;
      color: white;
      text-decoration: none;
      border-radius: 8px;
      font-size: 18px;
      margin: 20px 0;
    }
    .bookmarklet:hover { background: #0056b3; }
    .instructions {
      background: white;
      padding: 20px;
      border-radius: 8px;
      margin: 20px 0;
    }
    .instructions h2 { color: #444; margin-top: 0; }
    .instructions ol { line-height: 1.8; }
    code {
      background: #e9e9e9;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .note {
      background: #fff3cd;
      border: 1px solid #ffc107;
      padding: 15px;
      border-radius: 8px;
      margin: 20px 0;
    }
  </style>
</head>
<body>
  <h1>Portal Mapper Bookmarklet</h1>

  <p>This bookmarklet captures form elements from insurance carrier portals for automation configuration.</p>

  <a class="bookmarklet" href="${bookmarkletUrl}">📋 Capture Portal Forms</a>

  <div class="instructions">
    <h2>Installation</h2>
    <ol>
      <li>Drag the blue button above to your bookmarks bar</li>
      <li>Or right-click and select "Bookmark Link"</li>
    </ol>

    <h2>Usage</h2>
    <ol>
      <li>Navigate to the carrier portal's quote form page</li>
      <li>Click the bookmarklet in your bookmarks bar</li>
      <li>The captured data will be copied to your clipboard</li>
      <li>Open the browser console to see capture details</li>
      <li>Access the data via <code>window.__portalMapperCapture</code></li>
    </ol>
  </div>

  <div class="note">
    <strong>Note:</strong> The bookmarklet captures form selectors, labels, and options.
    You'll need to map these to standard field names when creating the carrier configuration.
  </div>

  <div class="instructions">
    <h2>What Gets Captured</h2>
    <ul>
      <li>All visible form inputs (text, select, radio, checkbox)</li>
      <li>CSS selectors and XPath for each element</li>
      <li>Associated labels and placeholder text</li>
      <li>Select/radio options with values</li>
      <li>Button elements for form submission</li>
      <li>Element positions (for visual reference)</li>
    </ul>
  </div>
</body>
</html>`;
}

/**
 * CLI usage: npx tsx src/portal-mapper/bookmarklet.ts
 * This will output the bookmarklet URL and HTML page
 */
export function printBookmarklet(): void {
  console.log('Bookmarklet URL:');
  console.log(generateBookmarklet());
  console.log('\n---\n');
  console.log('HTML Page:');
  console.log(generateBookmarkletPage());
}
