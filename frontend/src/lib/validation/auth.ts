export const PASSWORD_MIN_LENGTH = 8;

export interface PasswordValidationDetails {
  isValid: boolean;
  hasMinLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
  error: string | null;
}

const LOCAL_PART_REGEX = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN_LABEL_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const TLD_REGEX = /^[A-Za-z]{2,}$/;

/**
 * Validates standard email syntax including multi-part domains (e.g. .com.au, .co.in).
 */
export function isValidEmail(rawEmail: string): boolean {
  const email = rawEmail.trim();
  if (!email || email.length > 254 || /\s/.test(email)) {
    return false;
  }

  const atIndex = email.indexOf("@");
  if (atIndex <= 0 || atIndex !== email.lastIndexOf("@")) {
    return false;
  }

  const localPart = email.slice(0, atIndex);
  const domainPart = email.slice(atIndex + 1);

  if (
    !localPart ||
    localPart.length > 64 ||
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..") ||
    !LOCAL_PART_REGEX.test(localPart)
  ) {
    return false;
  }

  if (
    !domainPart ||
    domainPart.length > 253 ||
    !domainPart.includes(".") ||
    domainPart.startsWith(".") ||
    domainPart.endsWith(".") ||
    domainPart.includes("..")
  ) {
    return false;
  }

  const labels = domainPart.split(".");
  if (labels.length < 2) {
    return false;
  }

  for (const label of labels) {
    if (!DOMAIN_LABEL_REGEX.test(label)) {
      return false;
    }
  }

  const tld = labels[labels.length - 1];
  return TLD_REGEX.test(tld);
}

/**
 * Returns an actionable validation error message for an email input, or null if valid.
 */
export function validateEmail(
  rawEmail: string,
  emptyMessage = "Please enter your email address.",
  invalidMessage = "Please enter a valid email address (e.g., name@company.com)."
): string | null {
  const trimmed = rawEmail.trim();
  if (!trimmed) {
    return emptyMessage;
  }
  if (!isValidEmail(trimmed)) {
    return invalidMessage;
  }
  return null;
}

/**
 * Returns true when the string is a complete, valid email ending with `.com`
 * (case-insensitive) and has no trailing whitespace.
 */
export function hasCompletedDotComEmail(rawEmail: string): boolean {
  if (!rawEmail || /\s/.test(rawEmail)) {
    return false;
  }
  return /\.com$/i.test(rawEmail) && isValidEmail(rawEmail);
}

/**
 * Finds the first valid `<local>@<domain>.com` prefix in `rawEmail` (checking
 * only after `@`) so nothing typed or pasted after `.com` can be appended.
 */
function findValidDotComEmailEnd(rawEmail: string): string | null {
  const atIndex = rawEmail.indexOf("@");
  if (atIndex <= 0) {
    return null;
  }

  const domainPart = rawEmail.slice(atIndex + 1);
  const lowerDomain = domainPart.toLowerCase();
  let searchFrom = 0;

  while (true) {
    const idx = lowerDomain.indexOf(".com", searchFrom);
    if (idx === -1) {
      return null;
    }

    const endOfDotCom = atIndex + 1 + idx + 4;
    const candidate = rawEmail.slice(0, endOfDotCom);
    if (!/\s/.test(candidate) && isValidEmail(candidate)) {
      return candidate;
    }

    searchFrom = idx + 4;
  }
}

/**
 * Prevents typing or pasting any additional characters after a valid `.com`
 * email address while still allowing backspace/deletion and edits before `.com`.
 */
export function clampEmailAfterDotCom(
  prevEmail: string,
  nextEmail: string
): string {
  const completedNext = findValidDotComEmailEnd(nextEmail);
  if (completedNext !== null && nextEmail.length > completedNext.length) {
    return completedNext;
  }

  if (
    hasCompletedDotComEmail(prevEmail) &&
    nextEmail.length > prevEmail.length &&
    nextEmail.toLowerCase().startsWith(prevEmail.toLowerCase())
  ) {
    return prevEmail;
  }

  return nextEmail;
}

/**
 * Evaluates password rules: minimum length + letters + numbers mandatory, special chars optional.
 */
export function getPasswordValidationDetails(
  password: string
): PasswordValidationDetails {
  const hasMinLength = password.length >= PASSWORD_MIN_LENGTH;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

  let error: string | null = null;
  if (!password) {
    error = "Please enter your password.";
  } else if (!hasMinLength) {
    error = `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  } else if (!hasLetter || !hasNumber) {
    error =
      "Password must include both letters and numbers (special characters are optional).";
  }

  return {
    isValid: error === null,
    hasMinLength,
    hasLetter,
    hasNumber,
    hasSpecialChar,
    error,
  };
}

/**
 * Returns an actionable validation error message for a password input, or null if valid.
 */
export function validatePassword(
  password: string,
  emptyMessage = "Please enter your password."
): string | null {
  if (!password) {
    return emptyMessage;
  }
  return getPasswordValidationDetails(password).error;
}
