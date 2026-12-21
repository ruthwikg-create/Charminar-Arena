import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";
import { isClerkServerConfigured } from "@/lib/env";

const clerkHandler = clerkMiddleware();

/**
 * Next.js 16 proxy entry point.
 * Attaches Clerk session context when Clerk keys are configured.
 * NOTE: Every protected page, API route, and server action still performs its
 * own server-side auth, role, and ownership verification independently.
 */
export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!isClerkServerConfigured()) {
    return NextResponse.next();
  }
  return clerkHandler(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp3|wav|ogg|glb|gltf|wasm)).*)",
    "/(api|trpc)(.*)",
  ],
};
