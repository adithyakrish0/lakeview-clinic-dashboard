import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <Card className="max-w-md p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary-muted text-primary">
          <Compass className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-semibold tracking-tight">Page not found</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
          That page doesn't exist. The dashboard, leads table and importer are all reachable from the
          sidebar.
        </p>
        <Button asChild className="mt-6">
          <Link href="/dashboard">Back to overview</Link>
        </Button>
      </Card>
    </div>
  );
}
