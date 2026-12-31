import { type NextRequest, NextResponse } from "next/server";
import { siteConfig } from "./config/site.config";
import {
  DIFFICULTY_COOKIE_NAME,
  type DifficultyLevelEnum,
  VALID_DIFFICULTY_LEVELS,
} from "./features/bill-difficulty/shared/types";
import { parseDifficultyLevel } from "./features/bill-difficulty/shared/utils/parse-difficulty-level";
import {
  createUnauthorizedResponse,
  getBasicAuthConfig,
  validateBasicAuth,
} from "./lib/basic-auth";

export function middleware(request: NextRequest) {
  // 合言葉が設定されている間は、ブラウザ以外からのアクセスも含めて中身を見せない
  const authConfig = getBasicAuthConfig();
  if (
    authConfig &&
    !isOpenWithoutAuth(request.nextUrl.pathname) &&
    !validateBasicAuth(request, authConfig)
  ) {
    return createUnauthorizedResponse();
  }

  if (isClosedPath(request.nextUrl.pathname)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // /dev routes: 本番では404、開発およびVercelプレビューでは許可
  if (request.nextUrl.pathname.startsWith("/dev")) {
    const isDevOrPreview =
      process.env.NODE_ENV === "development" ||
      process.env.VERCEL_ENV === "preview";
    if (!isDevOrPreview) {
      return NextResponse.redirect(new URL("/not-found", request.url));
    }
    return NextResponse.next();
  }

  return _handleDifficultyCookie(request);
}

/**
 * 有効な難易度レベルかチェック
 */
export function isValidDifficultyLevel(
  value: string | null
): value is DifficultyLevelEnum {
  if (!value) return false;
  return VALID_DIFFICULTY_LEVELS.includes(value as DifficultyLevelEnum);
}

/**
 * 現在のページの難易度だけをServer Componentsへ渡す。
 * ブラウザに残っている旧Cookieは使わず、URL指定がなければnormal。
 */
function _handleDifficultyCookie(request: NextRequest): NextResponse {
  const { searchParams } = new URL(request.url);
  const difficulty = parseDifficultyLevel(searchParams.get("difficulty"));
  request.cookies.set(DIFFICULTY_COOKIE_NAME, difficulty);
  return NextResponse.next({ request: { headers: request.headers } });
}

/**
 * 使っていない機能の入口。外から AI を動かされたり、下書きを見られたりしないように閉じる。
 */
export function isClosedPath(pathname: string): boolean {
  const { aiChat, aiInterview } = siteConfig.features;
  return (
    (!aiChat && pathname.startsWith("/api/chat")) ||
    (!aiInterview && pathname.startsWith("/api/interview/")) ||
    pathname.startsWith("/preview/general-questions")
  );
}

/**
 * 合言葉がなくても通すパス。画面の部品と画像、独自の鍵で守られた更新通知だけ。
 */
export function isOpenWithoutAuth(pathname: string): boolean {
  return (
    pathname === "/api/revalidate" ||
    pathname.startsWith("/_next/static/") ||
    pathname === "/_next/image" ||
    /\.(?:png|jpe?g|svg|webp|avif|gif|ico|woff2?)$/.test(pathname)
  );
}
