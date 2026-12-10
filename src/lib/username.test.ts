import { expect, test } from "bun:test";
import { isValidUsername, looksLikeEmail, normalizeUsername } from "./username";

test("a username is matched whatever capitals the person types", () => {
  expect(normalizeUsername("  Hnazari ")).toBe("hnazari");
});

test("usernames are 3 to 30 letters, numbers, dots, dashes or underscores", () => {
  expect(isValidUsername("Hnazari")).toBe(true);
  expect(isValidUsername("ab")).toBe(false);
  expect(isValidUsername("has space")).toBe(false);
  expect(isValidUsername("a".repeat(31))).toBe(false);
});

test("an email address is still accepted in the username field", () => {
  expect(looksLikeEmail("coach@club.com")).toBe(true);
  expect(looksLikeEmail("hnazari")).toBe(false);
});
