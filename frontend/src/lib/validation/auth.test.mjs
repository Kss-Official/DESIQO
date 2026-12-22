import test from "node:test";
import assert from "node:assert/strict";
import {
  clampEmailAfterDotCom,
  getPasswordValidationDetails,
  hasCompletedDotComEmail,
  isValidEmail,
  validateEmail,
  validatePassword,
} from "./auth.ts";

test("isValidEmail accepts valid email addresses including .com and other TLDs", () => {
  const validEmails = [
    "user@example.com",
    "bob+work@sub.company.co.in",
    "founder@startup-1.io",
    "priya.kushwah@desiqo.org",
    "  trimmed@example.com  ",
  ];

  for (const email of validEmails) {
    assert.equal(isValidEmail(email), true, `Expected valid email: ${email}`);
    assert.equal(validateEmail(email), null);
  }
});

test("isValidEmail rejects malformed email addresses", () => {
  const invalidEmails = [
    "",
    "   ",
    "plainaddress",
    "user@",
    "@example.com",
    "user@example",
    "user@example.",
    "user@.com",
    "user..name@example.com",
    ".user@example.com",
    "user.@example.com",
    "user@example..com",
    "user name@example.com",
    "user@example.c",
    "user@example.123",
    "user@@example.com",
    "user@example.com.12",
  ];

  for (const email of invalidEmails) {
    assert.equal(isValidEmail(email), false, `Expected invalid email: ${email}`);
    assert.ok(validateEmail(email));
  }
});

test("clampEmailAfterDotCom blocks additional characters after a valid .com email", () => {
  assert.equal(hasCompletedDotComEmail("alice@company.com"), true);
  assert.equal(hasCompletedDotComEmail("alice@company.COM"), true);
  assert.equal(hasCompletedDotComEmail("alice@.com"), false);
  assert.equal(hasCompletedDotComEmail("alice@company.co"), false);

  // Typing characters after valid .com is blocked
  assert.equal(
    clampEmailAfterDotCom("alice@company.com", "alice@company.comx"),
    "alice@company.com"
  );
  assert.equal(
    clampEmailAfterDotCom("alice@company.com", "alice@company.com."),
    "alice@company.com"
  );
  assert.equal(
    clampEmailAfterDotCom("alice@company.com", "alice@company.com "),
    "alice@company.com"
  );

  // Pasting extra characters after .com truncates right at .com
  assert.equal(
    clampEmailAfterDotCom("", "alice@company.com.au"),
    "alice@company.com"
  );
  assert.equal(
    clampEmailAfterDotCom("alice@company.co", "alice@company.com123"),
    "alice@company.com"
  );

  // Editing before .com and deleting/backspacing still work normally
  assert.equal(
    clampEmailAfterDotCom("alice@company.com", "alice2@company.com"),
    "alice2@company.com"
  );
  assert.equal(
    clampEmailAfterDotCom("alice@company.com", "alice@company.co"),
    "alice@company.co"
  );

  // .com in the local part before @ is not locked prematurely
  assert.equal(
    clampEmailAfterDotCom("john.com@", "john.com@gmail.com"),
    "john.com@gmail.com"
  );
  assert.equal(
    clampEmailAfterDotCom("john.com@gmail.com", "john.com@gmail.comx"),
    "john.com@gmail.com"
  );

  // Non-.com valid emails remain unrestricted
  assert.equal(
    clampEmailAfterDotCom("alice@company.co.", "alice@company.co.in"),
    "alice@company.co.in"
  );
});

test("validatePassword requires letters and numbers and treats special characters as optional", () => {
  const alphaNumeric = getPasswordValidationDetails("Desiqo12");
  assert.equal(alphaNumeric.isValid, true);
  assert.equal(alphaNumeric.hasLetter, true);
  assert.equal(alphaNumeric.hasNumber, true);
  assert.equal(alphaNumeric.hasSpecialChar, false);
  assert.equal(validatePassword("Desiqo12"), null);

  const withSpecial = getPasswordValidationDetails("Desiqo@12!");
  assert.equal(withSpecial.isValid, true);
  assert.equal(withSpecial.hasLetter, true);
  assert.equal(withSpecial.hasNumber, true);
  assert.equal(withSpecial.hasSpecialChar, true);
  assert.equal(validatePassword("Desiqo@12!"), null);

  assert.match(validatePassword("OnlyLetters") ?? "", /letters and numbers/i);
  assert.match(validatePassword("Letters!@#") ?? "", /letters and numbers/i);
  assert.match(validatePassword("12345678") ?? "", /letters and numbers/i);
  assert.match(validatePassword("1234!@#$") ?? "", /letters and numbers/i);
  assert.match(validatePassword("Abc1234") ?? "", /at least 8 characters/i);
  assert.equal(
    validatePassword("", "Please enter a password."),
    "Please enter a password."
  );
});
