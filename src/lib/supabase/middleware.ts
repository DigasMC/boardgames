import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims?.sub
    ? { id: claimsData.claims.sub }
    : null;

  const path = request.nextUrl.pathname;
  const isAuthRoute =
    path.startsWith("/login") ||
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/signup");
  // API routes authenticate themselves (cookies, PAT, or JWT Bearer).
  // Do not redirect Bearer/MCP clients to the HTML login page.
  const isApiRoute = path.startsWith("/api/");
  const isPublic =
    path === "/" ||
    path === "/privacy" ||
    path === "/terms" ||
    path === "/robots.txt" ||
    path === "/sitemap.xml" ||
    path === "/llms.txt" ||
    path === "/llms-full.txt" ||
    path.startsWith("/.well-known/") ||
    path === "/~offline" ||
    path === "/manifest.webmanifest" ||
    path === "/sw.js" ||
    path.startsWith("/swe-worker") ||
    path.startsWith("/widgets/") ||
    path.startsWith("/reel/") ||
    path.startsWith("/u/") ||
    isAuthRoute ||
    path.startsWith("/auth/callback") ||
    path.startsWith("/_next") ||
    path === "/favicon.ico" ||
    path.startsWith("/favicon/") ||
    isApiRoute;

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    const nextTarget = `${path}${request.nextUrl.search}`;
    url.searchParams.set("next", nextTarget);
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/collection";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
