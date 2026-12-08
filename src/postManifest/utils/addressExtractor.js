/**
 * Smart extractor for Indian Postal address cards
 * Extracts Name, Mobile, Pincode, and cleans text
 */
export function extractAddressDetails(rawText = '') {
  if (!rawText || typeof rawText !== 'string') {
    return {
      receiverName: '',
      receiverMobile: '',
      pincode: '',
      cleanText: ''
    };
  }

  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  let receiverName = '';
  let receiverMobile = '';
  let pincode = '';

  // 1. Extract 6-digit Indian Pincode: [1-9][0-9]{5}
  // Try line with PIN / PINCODE keyword first
  for (const line of lines) {
    const pinKeywordMatch = line.match(/(?:pin\s*code|pincode|pin)[-:\s]*([1-9]\d{5})\b/i);
    if (pinKeywordMatch) {
      pincode = pinKeywordMatch[1];
      break;
    }
  }

  // Fallback: search anywhere in text for 6 consecutive digits
  if (!pincode) {
    const generalPinMatch = rawText.match(/\b([1-9]\d{5})\b/);
    if (generalPinMatch) {
      pincode = generalPinMatch[1];
    }
  }

  // 2. Extract 10-digit Indian Mobile number starting with 6, 7, 8, or 9
  // First look for explicit phone prefixes
  for (const line of lines) {
    const phoneKeywordMatch = line.match(/(?:phone|mobile|mob|contact|ph|two phone number|cell)[-:\s]*(?:(?:\+?91[\s-]?)?([6-9]\d{9}))/i);
    if (phoneKeywordMatch) {
      receiverMobile = phoneKeywordMatch[1];
      break;
    }
  }

  // Fallback: search for any 10-digit mobile number starting with 6, 7, 8, 9
  if (!receiverMobile) {
    // Check with optional +91 prefix
    const mobileMatch = rawText.match(/(?:(?:\+?91[\s-]?)?\b([6-9]\d{9})\b)/);
    if (mobileMatch) {
      receiverMobile = mobileMatch[1];
    }
  }

  // 3. Extract Receiver Name
  // Look for explicit "Name - Girish" or "Name: Girish" or "Customer: Girish"
  for (const line of lines) {
    const nameMatch = line.match(/^(?:name|recipient|customer|attn|to\s*name)\s*[-:]\s*(.+)$/i);
    if (nameMatch) {
      receiverName = nameMatch[1].trim();
      break;
    }
  }

  // Fallback: Determine receiver name from initial lines
  if (!receiverName && lines.length > 0) {
    // Filter out greeting/routing lines like "To,", "To", "Courier to:"
    const nonHeaderLines = lines.filter(l => !/^(?:to\s*[:,-]?|delivery\s*to\s*[:,-]?)$/i.test(l));

    if (nonHeaderLines.length > 0) {
      const candidate = nonHeaderLines[0];
      // Clean candidate of any leading "Name - " or "To, "
      const cleaned = candidate.replace(/^(?:to\s*[:,-]?\s*|name\s*[-:]\s*)/i, '').trim();

      // Make sure it doesn't look like an address line (Door no, Flat, Plot, Ph)
      if (!/^(?:door|flat|plot|no|ph|house|near|opp|d\.no|building|shop)\b/i.test(cleaned)) {
        receiverName = cleaned;
      } else if (nonHeaderLines.length > 1) {
        // Maybe line 2 is the name
        const candidate2 = nonHeaderLines[1].replace(/^(?:name\s*[-:]\s*)/i, '').trim();
        if (!/^(?:door|flat|plot|no|ph|house|near|opp|d\.no)\b/i.test(candidate2)) {
          receiverName = candidate2;
        }
      }
    }
  }

  // Format name nicely
  if (receiverName) {
    // Strip trailing commas, dashes
    receiverName = receiverName.replace(/[,\-:;]+$/, '').trim();
  }

  return {
    receiverName: receiverName.toUpperCase(),
    receiverMobile,
    pincode,
    cleanText: rawText.trim()
  };
}
