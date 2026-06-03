import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default function middleware(req) {
  // If in development mode and no google client id is configured, bypass auth!
  if (process.env.NODE_ENV === "development" && !process.env.GOOGLE_CLIENT_ID) {
    return NextResponse.next();
  }
  
  // Otherwise, run next-auth middleware protection
  return withAuth(
    function middleware(req) {
      return NextResponse.next();
    },
    {
      callbacks: {
        authorized: ({ token }) => !!token,
      },
      pages: {
        signIn: "/auth/signin",
      }
    }
  )(req);
}

export const config = {
  matcher: [
    // Protect all pages and api routes, excluding auth routes, signin page, static files, and health probes
    "/((?!api/auth|auth/signin|_next/static|_next/image|favicon.ico|api/health).*)",
  ],
};
