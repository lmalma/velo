import { describe, it, expect } from "vitest";
import { generateToken, buildPixelHtml } from "./pixel";

describe("openTracking pixel helpers", () => {
  it("generates unique, url-safe hex tokens", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[a-f0-9]+$/);
    expect(a).not.toContain("-");
  });

  it("builds a hidden 1x1 pixel img pointing at the token gif", () => {
    const html = buildPixelHtml("https://t.example.com", "abc123");
    expect(html).toContain('src="https://t.example.com/p/abc123.gif"');
    expect(html).toContain('width="1"');
    expect(html).toContain('height="1"');
  });

  it("url-encodes the token in the pixel src", () => {
    const html = buildPixelHtml("https://t.example.com", "a/b c");
    expect(html).toContain("/p/a%2Fb%20c.gif");
  });
});
