import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { LoginForm } from "@/components/auth/login-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { isSupabaseConfigured } from "@/lib/data";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-[380px] space-y-6">
        <Brand className="justify-center" />

        <Card className="p-6">
          {isSupabaseConfigured ? (
            <>
              <div className="mb-5 space-y-1">
                <h1 className="text-lg font-semibold tracking-tight">Sign in to your workspace</h1>
                <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                  Leads are scoped to your account with Postgres Row Level Security.
                </p>
              </div>
              <Suspense fallback={<Skeleton className="h-48 w-full" />}>
                <LoginForm />
              </Suspense>
            </>
          ) : (
            <div className="space-y-4 text-center">
              <h1 className="text-lg font-semibold tracking-tight">Local demo mode</h1>
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                This deployment has no Supabase project attached, so it runs entirely in your
                browser — no account needed. Load the demo dataset and explore every feature.
              </p>
              <Button asChild className="w-full">
                <Link href="/dashboard">
                  Open the dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          )}
        </Card>

        <p className="text-center text-[11px] text-muted-foreground">
          Lakeview Clinic · Internal operations tool
        </p>
      </div>
    </div>
  );
}
