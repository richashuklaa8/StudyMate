import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SETTINGS_KEY, studyRepo } from "../storage/repository";
import type { BackendCapabilities } from "../types/studymate";
import { getServiceStatusSummary } from "./serviceStatus";

describe("Service Status & Environment API configuration", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => store.set(key, value),
          removeItem: (key: string) => store.delete(key),
          clear: () => store.clear(),
        },
      },
      configurable: true,
    });
  });

  it("maps checking, operational, and unavailable states to public-friendly labels", () => {
    expect(getServiceStatusSummary(null, false).label).toBe("Checking service availability...");
    expect(
      getServiceStatusSummary(
        {
          reachable: true,
          version: "v2",
          aiConfigured: true,
          model: "gemini-2.5-flash",
          message: "ok",
          checkedAt: "2026-01-01T00:00:00.000Z",
        },
        true
      ).label
    ).toBe("Checking service availability...");

    const okStatus: BackendCapabilities = {
      reachable: true,
      version: "v2",
      aiConfigured: true,
      aiVerified: true,
      aiStatus: "available",
      model: "gemini-3.5-flash-lite",
      message: "ok",
      checkedAt: "2026-01-01T00:00:00.000Z",
    };
    expect(getServiceStatusSummary(okStatus, false).label).toBe("All systems operational");

    const unverifiedStatus: BackendCapabilities = {
      ...okStatus,
      aiVerified: false,
      aiStatus: "configured_unverified",
    };
    expect(getServiceStatusSummary(unverifiedStatus, false).label).toBe("All systems operational");

    const degradedStatus: BackendCapabilities = {
      ...okStatus,
      aiVerified: false,
      aiStatus: "degraded",
    };
    expect(getServiceStatusSummary(degradedStatus, false).label).toBe(
      "Some services are temporarily unavailable"
    );

    const unconfiguredStatus: BackendCapabilities = {
      ...okStatus,
      aiConfigured: false,
      aiVerified: false,
      aiStatus: "unconfigured",
    };
    expect(getServiceStatusSummary(unconfiguredStatus, false).label).toBe(
      "Some services are temporarily unavailable"
    );

    const downStatus: BackendCapabilities = {
      reachable: false,
      version: "unknown",
      aiConfigured: null,
      aiVerified: null,
      aiStatus: null,
      model: null,
      message: "offline",
      checkedAt: "2026-01-01T00:00:00.000Z",
    };
    expect(getServiceStatusSummary(downStatus, false).label).toBe(
      "Some services are temporarily unavailable"
    );
  });

  it("keeps apiBaseUrl driven by environment defaults and does not persist it to localStorage", () => {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ apiBaseUrl: "http://stale-url.example", userName: "Aria" })
    );
    const loaded = studyRepo.loadSettings();
    expect(loaded.userName).toBe("Aria");
    expect(loaded.apiBaseUrl).toBe(DEFAULT_SETTINGS.apiBaseUrl);

    studyRepo.saveSettings(loaded);
    const rawSaved = window.localStorage.getItem(SETTINGS_KEY) ?? "{}";
    expect(JSON.parse(rawSaved).apiBaseUrl).toBeUndefined();
  });
});
