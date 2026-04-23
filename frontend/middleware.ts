import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

/**
 * Public routes — accessible without authentication.
 * Everything else is protected by Clerk.
 */
const isPublicRoute = createRouteMatcher([
  '/',                     // Landing page
  '/sign-in(.*)',          // Clerk sign-in
  '/sign-up(.*)',          // Clerk sign-up
  '/api/webhooks(.*)',     // Agent/backend webhooks must not require user auth
]);

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
  return NextResponse.next();
});

export const config = {
  matcher: [
    // Run on all paths except Next.js internals and static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
