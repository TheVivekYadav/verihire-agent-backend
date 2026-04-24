import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

/**
 * Routes that require authentication.
 * '/' (landing page) is intentionally NOT listed here so guests can view it.
 * /sign-in and /sign-up are also not listed — Clerk handles them natively.
 */
const isProtectedRoute = createRouteMatcher([
  '/interview(.*)',
  '/profile(.*)',
  '/dashboard(.*)',
  '/history(.*)',
  '/projects(.*)',
  '/dsa(.*)',
  '/dl(.*)',
  '/request-agent(.*)',
  '/api/token(.*)',
  '/api/connection-details',
  '/api/dashboard(.*)',
  '/api/resume(.*)',
  '/api/github(.*)',
  '/api/dl(.*)',
  '/api/interview(.*)',
  '/api/billing(.*)',
  '/api/agent-requests(.*)',
  // NOTE: /join/* and /api/rooms/*/info are intentionally NOT listed — public for candidates
]);



export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) await auth.protect();
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
