import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isClosedPath,
  isOpenWithoutAuth,
  isValidDifficultyLevel,
  middleware,
} from "./middleware";

describe("page-scoped difficulty", () => {
  it.each([
    ["", "normal"],
    ["?difficulty=hard", "hard"],
    ["?difficulty=normal", "normal"],
    ["?difficulty=invalid", "normal"],
    ["?topic=another-theme", "normal"],
  ])("uses the current URL %s instead of a saved global preference", (query, expected) => {
    const request = new NextRequest(
      `https://example.com/committees/plenary/1/8${query}`,
      {
        headers: { cookie: "bill_difficulty_level=hard; other=value" },
      }
    );
    const response = middleware(request);
    expect(request.cookies.get("bill_difficulty_level")?.value).toBe(expected);
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      `bill_difficulty_level=${expected}`
    );
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      "other=value"
    );
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("does not carry a detailed page's setting to the next page or prefetch", () => {
    const detailed = new NextRequest(
      "https://example.com/bills/first?difficulty=hard"
    );
    middleware(detailed);
    const nextPage = new NextRequest("https://example.com/bills/second", {
      headers: {
        cookie: detailed.headers.get("cookie") ?? "",
        "next-router-prefetch": "1",
      },
    });
    middleware(nextPage);
    expect(nextPage.cookies.get("bill_difficulty_level")?.value).toBe("normal");
  });
});

describe("isValidDifficultyLevel", () => {
  it("should return true for 'normal'", () => {
    expect(isValidDifficultyLevel("normal")).toBe(true);
  });

  it("should return true for 'hard'", () => {
    expect(isValidDifficultyLevel("hard")).toBe(true);
  });

  it("should return false for invalid value", () => {
    expect(isValidDifficultyLevel("easy")).toBe(false);
  });

  it("should return false for empty string", () => {
    expect(isValidDifficultyLevel("")).toBe(false);
  });

  it("should return false for null", () => {
    expect(isValidDifficultyLevel(null)).toBe(false);
  });
});

describe("合言葉", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const status = (path: string, headers: Record<string, string> = {}) =>
    middleware(new NextRequest(`https://example.com${path}`, { headers }))
      .status;
  const setPassword = () => {
    vi.stubEnv("BASIC_AUTH_USER", "ashiya");
    vi.stubEnv("BASIC_AUTH_PASSWORD", "a:b");
  };

  it.each([
    [{}],
    [{ accept: "text/html" }],
    [{ accept: "*/*" }],
    [{ rsc: "1" }],
    [{ "user-agent": "Chrome-Lighthouse" }],
    [{ authorization: `Basic ${btoa("ashiya:wrong")}` }],
  ])("合言葉がなければ、どんなアクセスにも中身を見せない %j", (headers) => {
    setPassword();
    for (const path of [
      "/",
      "/politicians/votes",
      "/api/recent-publications",
    ]) {
      expect(status(path, headers)).toBe(401);
    }
  });

  it("正しい合言葉なら通す（記号の「:」を含んでもよい）", () => {
    setPassword();
    expect(status("/", { authorization: `Basic ${btoa("ashiya:a:b")}` })).toBe(
      200
    );
  });

  it("合言葉の設定がなければ、だれでも見られる", () => {
    expect(status("/")).toBe(200);
  });

  it("画面の部品と更新通知だけは通す", () => {
    expect(isOpenWithoutAuth("/_next/static/a.js")).toBe(true);
    expect(isOpenWithoutAuth("/img/logo.png")).toBe(true);
    expect(isOpenWithoutAuth("/api/revalidate")).toBe(true);
    expect(isOpenWithoutAuth("/sitemap.xml")).toBe(false);
    expect(isOpenWithoutAuth("/bills/1")).toBe(false);
  });
});

describe("使っていない機能の入口", () => {
  it.each([
    "/api/chat",
    "/api/interview/chat",
    "/api/interview/complete",
    "/preview/general-questions",
  ])("%s は404にする", (path) => {
    expect(isClosedPath(path)).toBe(true);
    expect(
      middleware(new NextRequest(`https://example.com${path}`)).status
    ).toBe(404);
  });

  it("公開しているページは閉じない", () => {
    for (const path of [
      "/",
      "/general-questions",
      "/api/recent-publications",
    ]) {
      expect(isClosedPath(path)).toBe(false);
    }
  });
});

describe("/dev route access control", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows /dev routes when VERCEL_ENV is preview", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    const request = new NextRequest(
      "https://example.vercel.app/dev/features/general-questions/chat-style"
    );
    const response = middleware(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("redirects /dev routes to /not-found in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    const request = new NextRequest(
      "https://example.vercel.app/dev/features/general-questions/chat-style"
    );
    const response = middleware(request);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://example.vercel.app/not-found"
    );
  });
});
