import { describe, expect, it } from "vitest";
import { accessCodeAnalyticsPath, customerAnalyticsPath, redactEvent } from "@/lib/analytics";

const token = "hemmelig-token-1234567890";
const origin = "https://kunde.chenmedia.no";

describe("sidenavn for statistikk", () => {
  it("bruker kort adresse, ellers kundenavnet, ellers ID, aldri tokenet", () => {
    expect(customerAnalyticsPath({ slug: "startuplab", customerName: "Startuplab Oslo", customerId: "c1" })).toBe("/kunde/startuplab");
    expect(customerAnalyticsPath({ customerName: "Bær & Søn AS", customerId: "c1" })).toBe("/kunde/baer-son-as");
    expect(customerAnalyticsPath({ customerName: "!!", customerId: "c1" })).toBe("/kunde/c1");
    expect(accessCodeAnalyticsPath("startuplab")).toBe("/kunde/startuplab/kode");
  });
});

describe("redactEvent (Vercel Analytics)", () => {
  it("bytter den ekte adressen med sidenavnet, uten query og fragment", () => {
    const out = redactEvent({ type: "pageview", url: `${origin}/k/${token}?utm=x#pakker` }, "/kunde/startuplab");
    expect(out).toEqual({ type: "pageview", url: `${origin}/kunde/startuplab` });
    expect(JSON.stringify(out)).not.toContain(token);
  });

  it("vasker også egne hendelser", () => {
    expect(redactEvent({ type: "event", url: `${origin}/k/${token}` }, "/kunde/x")).toEqual({ type: "event", url: `${origin}/kunde/x` });
  });

  it("sender ingenting uten gyldig sidenavn, eller hvis sidenavnet ser ut som en kundelenke", () => {
    expect(redactEvent({ type: "pageview", url: `${origin}/k/${token}` }, null)).toBeNull();
    expect(redactEvent({ type: "pageview", url: `${origin}/k/${token}` }, `/k/${token}`)).toBeNull();
    expect(redactEvent({ type: "pageview", url: `${origin}/` }, "//evil.example/")).toBeNull();
    expect(redactEvent({ type: "pageview", url: "ikke en adresse" }, "/kunde/x")).toBeNull();
  });
});
