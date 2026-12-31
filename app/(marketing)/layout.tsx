import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-18 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
          <Logo />
          <div className="flex h-10 items-center gap-3">
            <Link
              href="/pricing"
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "max-sm:hidden",
              )}
            >
              Pricing
            </Link>
            <Suspense>
              <Show when="signed-out">
                <SignInButton>
                  <Button variant="ghost">Sign in</Button>
                </SignInButton>
                <SignUpButton>
                  <Button>Sign up</Button>
                </SignUpButton>
              </Show>
              <Show when="signed-in">
                <Link href="/dashboard" className={buttonVariants()}>
                  Dashboard
                </Link>
                <UserButton />
              </Show>
            </Suspense>
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-12 sm:px-8">
          <Logo />
          <Link
            href="/pricing"
            className="text-sm underline-offset-4 hover:underline sm:hidden"
          >
            Pricing
          </Link>
          <p className="text-sm text-muted-foreground">
            A portfolio project. Businesses shown here are examples.
          </p>
        </div>
      </footer>
    </>
  );
}
