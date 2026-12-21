import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { isClerkPublicConfigured } from "@/lib/env";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Sign In" };

export default function SignInPage() {
  if (!isClerkPublicConfigured()) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-4">
        <h1 className="font-display text-2xl text-ivory">Sign In Pending Setup</h1>
        <p className="text-sm text-ivory-muted">
          Add <code className="font-mono text-brass">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and{" "}
          <code className="font-mono text-brass">CLERK_SECRET_KEY</code> to{" "}
          <code className="font-mono text-brass">.env.local</code> to enable Clerk login.
        </p>
        <Button asChild variant="brass">
          <Link href="/">Return Home</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-12">
      <SignIn />
    </div>
  );
}
