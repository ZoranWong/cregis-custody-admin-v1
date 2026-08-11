import { describe, expect, it } from "vitest";
import router from "./index";

describe("router base", () => {
  it("uses Vite base URL for history mode deployments", () => {
    const expectedBase = import.meta.env.BASE_URL.replace(/\/$/, "");

    expect(router.options.history.base).toBe(expectedBase);
  });
});
