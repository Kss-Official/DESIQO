import { clampEmailAfterDotCom, validateEmail } from "./auth";

export const COMPANY_NAME_MAX_LENGTH = 100;
export const COMPANY_ADDRESS_MAX_LENGTH = 100;
export const OWNER_NAME_MAX_LENGTH = 25;
export const BUSINESS_GOALS_MAX_LENGTH = 25;
export const INDIAN_MOBILE_LENGTH = 10;

const LETTERS_AND_SPACES_REGEX = /^[A-Za-z ]+$/;
const ADDRESS_ALLOWED_REGEX = /^[A-Za-z0-9 ,.\-/#&():']+$/;
const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
const WEBSITE_HOST_REGEX =
  /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

export function normalizeAndValidateWebsiteUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }
  const hasExplicitScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  if (hasExplicitScheme && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  const candidate = hasExplicitScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname || !WEBSITE_HOST_REGEX.test(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function validateWebsiteUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return "Please enter your website URL (e.g. https://yourbusiness.com).";
  }
  if (!normalizeAndValidateWebsiteUrl(trimmed)) {
    return "Please enter a valid website URL (e.g. https://yourbusiness.com).";
  }
  return null;
}

export function sanitizeLettersAndSpacesInput(
  rawValue: string,
  maxLength: number
): { value: string; hadInvalidChars: boolean; truncated: boolean } {
  const cleaned = rawValue.replace(/[^A-Za-z ]/g, "");
  const hadInvalidChars = cleaned !== rawValue;
  const truncated = cleaned.length > maxLength;
  return {
    value: cleaned.slice(0, maxLength),
    hadInvalidChars,
    truncated,
  };
}

export function validateLettersAndSpaces(
  rawValue: string,
  fieldLabel: string,
  maxLength: number
): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return `Please enter ${fieldLabel}.`;
  }
  if (rawValue.length > maxLength) {
    return `${fieldLabel} must not exceed ${maxLength} characters.`;
  }
  if (!LETTERS_AND_SPACES_REGEX.test(rawValue)) {
    return `${fieldLabel} can only contain letters and spaces.`;
  }
  return null;
}

export function sanitizeCompanyEmailInput(
  prevEmail: string,
  nextEmail: string
): { value: string; blockedAfterDotCom: boolean } {
  const clamped = clampEmailAfterDotCom(prevEmail, nextEmail);
  return {
    value: clamped,
    blockedAfterDotCom: clamped !== nextEmail,
  };
}

export function validateCompanyEmail(rawEmail: string): string | null {
  const error = validateEmail(
    rawEmail,
    "Please enter your company email address.",
    "Please enter a valid company email address (e.g., name@company.com)."
  );
  if (error) {
    return error;
  }
  const atIndex = rawEmail.trim().indexOf("@");
  const domainPart = atIndex >= 0 ? rawEmail.trim().slice(atIndex + 1) : "";
  if (/\.com.+/i.test(domainPart)) {
    return "Additional characters or numbers after .com are not allowed.";
  }
  return null;
}

export function sanitizeIndianMobileInput(rawValue: string): {
  value: string;
  hadInvalidChars: boolean;
  truncated: boolean;
} {
  let digits = rawValue.replace(/\D/g, "");
  const hadInvalidChars = digits !== rawValue;
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  const truncated = digits.length > INDIAN_MOBILE_LENGTH;
  return {
    value: digits.slice(0, INDIAN_MOBILE_LENGTH),
    hadInvalidChars,
    truncated,
  };
}

export function validateIndianMobileNumber(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return "Please enter a 10-digit Indian mobile number.";
  }
  if (!/^\d+$/.test(trimmed) || trimmed.length !== INDIAN_MOBILE_LENGTH) {
    return "Contact Number must be an exact 10-digit Indian mobile number.";
  }
  if (!INDIAN_MOBILE_REGEX.test(trimmed)) {
    return "Indian mobile number must start with 6, 7, 8, or 9 and contain 10 digits.";
  }
  return null;
}

export function sanitizeCompanyAddressInput(rawValue: string): {
  value: string;
  hadInvalidChars: boolean;
  truncated: boolean;
} {
  const cleaned = rawValue.replace(/[^A-Za-z0-9 ,.\-/#&():']/g, "");
  const hadInvalidChars = cleaned !== rawValue;
  const truncated = cleaned.length > COMPANY_ADDRESS_MAX_LENGTH;
  return {
    value: cleaned.slice(0, COMPANY_ADDRESS_MAX_LENGTH),
    hadInvalidChars,
    truncated,
  };
}

export function validateCompanyAddress(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return "Please enter your company address.";
  }
  if (rawValue.length > COMPANY_ADDRESS_MAX_LENGTH) {
    return `Company Address must not exceed ${COMPANY_ADDRESS_MAX_LENGTH} characters.`;
  }
  if (!ADDRESS_ALLOWED_REGEX.test(rawValue)) {
    return "Company Address can only contain letters, numbers, spaces, and common symbols (, . - / # & ( ) : ').";
  }
  return null;
}
