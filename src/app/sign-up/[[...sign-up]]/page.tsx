import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { isClerkPublicConfigured } from "@/lib/env";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Create Account" };

export default function SignUpPage() {
  if (!isClerkPublicConfigured()) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-4">
        <h1 className="font-display text-2xl text-ivory">Account Creation Unavailable</h1>
        <p className="text-sm text-ivory-muted">
          New player registration is currently paused. Please check back soon or reach out to the tournament desk.
        </p>
        <Button asChild variant="brass">
          <Link href="/">Return Home</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-12">
      <SignUp fallbackRedirectUrl="/" />
    </div>
  );
}
