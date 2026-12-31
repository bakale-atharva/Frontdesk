import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SetUpLink({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard"
      className={cn(buttonVariants({ size: "lg" }), "group self-start", className)}
    >
      Set up your business
      <ArrowRight
        aria-hidden
        className="transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}
