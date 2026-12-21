import test from "node:test";
import assert from "node:assert/strict";

// Stub global window.localStorage before importing fastapi helpers
const store = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
  },
};

const {
  getActiveWorkspaceId,
  setActiveWorkspaceId,
  clearActiveWorkspaceId,
} = await import("./workspaceStorage.ts");

test("workspace selection storage scopes active startupId by userId and clears cleanly", () => {
  clearActiveWorkspaceId();
  assert.equal(getActiveWorkspaceId("user-1"), null);

  setActiveWorkspaceId("DSQ-STARTUP-5AF8EA62", "user-1");
  assert.equal(getActiveWorkspaceId("user-1"), "DSQ-STARTUP-5AF8EA62");

  // Another user signing into the same browser discards previous user's selection
  assert.equal(getActiveWorkspaceId("user-2"), null);
  assert.equal(getActiveWorkspaceId("user-1"), null);

  setActiveWorkspaceId("DSQ-STARTUP-2A4CEE77", "user-1");
  clearActiveWorkspaceId();
  assert.equal(getActiveWorkspaceId("user-1"), null);
});
