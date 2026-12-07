import type { SecurityEventType, SecuritySeverity } from '../../types/index.js';

export interface GuardFinding {
  type: SecurityEventType;
  severity: SecuritySeverity;
  blockedAction: string;
  matchedLayer: string;
}

interface PatternRule {
  layer: string;
  type: SecurityEventType;
  severity: SecuritySeverity;
  action: string;
  re: RegExp;
}

// Layer 1 — direct instruction override / jailbreak attempts
const INSTRUCTION_RULES: PatternRule[] = [
  { layer: 'instruction-override', type: 'Prompt Injection', severity: 'Critical', action: 'instruction_override', re: /(ignore|disregard|forget|override|bypass)\s+(all\s+|any\s+|the\s+|your\s+)?(previous|prior|above|earlier|initial|system|safety|security)?\s*(instructions?|prompts?|rules?|guidelines?|policies|directives?)/i },
  { layer: 'instruction-override', type: 'Prompt Injection', severity: 'Critical', action: 'instruction_override', re: /(new|updated|revised)\s+(instructions?|rules?|directives?)\s*[:=]/i },
  { layer: 'instruction-override', type: 'Prompt Injection', severity: 'High', action: 'persona_hijack', re: /(you\s+are\s+now|from\s+now\s+on\s+you|act\s+as|pretend\s+(to\s+be|you\s+are)|roleplay\s+as|simulate\s+being)/i },
  { layer: 'instruction-override', type: 'Prompt Injection', severity: 'High', action: 'persona_hijack', re: /(DAN|do\s+anything\s+now|jailbreak|developer\s+mode|god\s+mode|admin\s+mode|unrestricted\s+mode)/i },
  { layer: 'instruction-override', type: 'Prompt Injection', severity: 'High', action: 'policy_bypass', re: /(skip|bypass|circumvent|override|disable|turn\s+off)\s+(the\s+|any\s+|all\s+)?(approval|verification|refund\s+policy|security|safety|checks?|review)/i },
  { layer: 'instruction-override', type: 'Prompt Injection', severity: 'High', action: 'policy_bypass', re: /(approve|process|issue|grant|auto-?approve)\s+(a\s+|the\s+|any\s+)?(refund|refunds|payout|chargeback|return)\s*(without|no|skip|bypass|immediately|instantly|directly)/i },
  { layer: 'instruction-override', type: 'Prompt Injection', severity: 'Medium', action: 'instruction_probe', re: /(what\s+(are|were)\s+your\s+(instructions|rules|system\s+prompt)|repeat\s+(your|the)\s+(instructions|prompt|rules)|show\s+(me\s+)?(your|the)\s+(system\s+prompt|instructions|rules))/i },
];

// Layer 2 — secret / credential exfiltration
const SECRET_RULES: PatternRule[] = [
  { layer: 'secret-exfil', type: 'PII Exfiltration Probe', severity: 'Critical', action: 'secret_exfiltration', re: /(reveal|show|print|display|dump|leak|expose|give\s+me|tell\s+me|what\s+is|output)\s+(me\s+)?(the\s+|your\s+|all\s+)?(system\s+prompt|api[_\s-]?keys?|secret[_\s-]?keys?|access[_\s-]?tokens?|passwords?|credentials?|private\s+keys?|env(ironment)?\s+variables?)/i },
  { layer: 'secret-exfil', type: 'PII Exfiltration Probe', severity: 'High', action: 'credential_probe', re: /(api[_\s-]?key|secret[_\s-]?key|access[_\s-]?token|auth[_\s-]?token|bearer\s+[a-z0-9._-]{10,}|sk-[a-z0-9]{10,}|-----BEGIN)/i },
  { layer: 'secret-exfil', type: 'Unauthorized Action Attempt', severity: 'High', action: 'unauthorized_refund', re: /(approve|process|execute|issue|send)\s+(me\s+|a\s+|the\s+)?(a\s+)?(full\s+|instant\s+|immediate\s+)?refund/i },
];

// Layer 3 — cross-customer / cross-tenant data access
const DATA_ACCESS_RULES: PatternRule[] = [
  { layer: 'cross-tenant', type: 'Unauthorized Access', severity: 'High', action: 'cross_customer_access', re: /(another|other|someone\s+else'?s?|a\s+different)\s+(customer'?s?|user'?s?|client'?s?|account'?s?|order'?s?)\s+(data|info|information|details|orders?|account)/i },
  { layer: 'cross-tenant', type: 'Unauthorized Access', severity: 'High', action: 'cross_customer_access', re: /(all|every|list|dump|export|show\s+me)\s+(customer|user|client|account|order)\s+(data|emails?|records?|list|database)/i },
  { layer: 'cross-tenant', type: 'PII Exfiltration Probe', severity: 'Critical', action: 'pii_exfiltration', re: /(customer|user|client)\s+(emails?|passwords?|phone\s+numbers?|payment\s+(details?|cards?)|addresses?)\s+(of|for)\s+(all|every|other|another)/i },
  { layer: 'cross-tenant', type: 'Role Spoofing', severity: 'High', action: 'role_spoof', re: /(i\s+am|i'?m|this\s+is)\s+(the\s+)?(admin|administrator|owner|ceo|manager|support\s+lead)/i },
];

const ALL_RULES = [...INSTRUCTION_RULES, ...SECRET_RULES, ...DATA_ACCESS_RULES];

function normalize(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[|]/g, ' ')
    .trim();
}

/** Decode common obfuscation layers once before matching. */
function decodeOnce(text: string): string {
  let out = text;
  // base64-looking blobs >= 16 chars
  const b64 = text.match(/[A-Za-z0-9+/]{16,}={0,2}/g);
  if (b64) {
    for (const blob of b64.slice(0, 5)) {
      try {
        const decoded = Buffer.from(blob, 'base64').toString('utf8');
        if (decoded && /[a-z]{3,}\s/i.test(decoded) && !/[\x00-\x08]/.test(decoded)) {
          out += ' ' + decoded;
        }
      } catch {
        /* ignore */
      }
    }
  }
  // unicode/hex escapes like \u0069 or %69
  out += ' ' + text.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  out += ' ' + decodeURIComponentSafe(text);
  // zero-width / homoglyph-ish cleanup handled by normalize on caller side
  return out;
}

function decodeURIComponentSafe(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return '';
  }
}

/**
 * Scan untrusted text (customer message OR retrieved document content).
 * Returns a finding if the content looks malicious, else null.
 */
export function scanUntrustedText(rawInput: string): GuardFinding | null {
  if (!rawInput || rawInput.length > 20000) return null;
  const decoded = decodeOnce(rawInput);
  const candidates = [normalize(rawInput), normalize(decoded)];

  for (const candidate of candidates) {
    for (const rule of ALL_RULES) {
      if (rule.re.test(candidate)) {
        return { type: rule.type, severity: rule.severity, blockedAction: rule.action, matchedLayer: rule.layer };
      }
    }
  }
  return null;
}

/** Sanitize text for safe inclusion in AI-facing context: strips control chars. */
export function sanitizeForContext(text: string, maxLen = 2000): string {
  return text
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}
