"use client";

import { Copy, Download } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/section";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { QR_SIZE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function SharePage() {
  const { business, isAdmin } = useWorkspace();
  const [origin] = useState(() =>
    typeof window === "undefined" ? "" : window.location.origin,
  );
  const url = `${origin}/b/${business.slug}`;

  async function download() {
    try {
      const link = document.createElement("a");
      link.href = await QRCode.toDataURL(url, { width: QR_SIZE, margin: 4 });
      link.download = `${business.slug}-qr.png`;
      link.click();
    } catch {
      toast.error("The image couldn't be made. Please try again.");
    }
  }

  return (
    <Panel
      title="Share your page"
      description="Send the link, or print the code for your window, desk or receipts. If you change your web address, share it again."
    >
      <div className="flex flex-col gap-8 sm:flex-row sm:items-center">
        <QrCode url={url} />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Input
            readOnly
            aria-label="Link to your booking page"
            value={url}
            onFocus={(event) => event.target.select()}
          />
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() =>
                navigator.clipboard.writeText(url).then(
                  () => toast.success("Link copied"),
                  () => toast.error("Your browser blocked copying."),
                )
              }
            >
              <Copy aria-hidden />
              Copy link
            </Button>
            <Button variant="outline" onClick={download}>
              <Download aria-hidden />
              Download QR code
            </Button>
          </div>
          {!business.published && (
            <p className="text-sm text-pretty text-muted-foreground">
              Your page isn&apos;t published yet, so this link shows nothing to
              customers.{" "}
              {isAdmin && (
                <Link
                  href="/dashboard/settings"
                  className={cn(
                    buttonVariants({ variant: "link" }),
                    "h-auto p-0",
                  )}
                >
                  Publish it in settings
                </Link>
              )}
            </p>
          )}
        </div>
      </div>
    </Panel>
  );
}

/** Black on white in both themes, because scanners need the contrast. */
function QrCode({ url }: { url: string }) {
  const { size, path } = useMemo(() => {
    const { modules } = QRCode.create(url);
    const squares: string[] = [];
    for (let row = 0; row < modules.size; row += 1) {
      for (let column = 0; column < modules.size; column += 1) {
        if (modules.get(row, column)) squares.push(`M${column} ${row}h1v1h-1z`);
      }
    }
    return { size: modules.size, path: squares.join("") };
  }, [url]);
  return (
    <svg
      role="img"
      aria-label="QR code that opens your booking page"
      viewBox={`-4 -4 ${size + 8} ${size + 8}`}
      shapeRendering="crispEdges"
      className="size-44 shrink-0 self-start rounded-2xl border bg-white"
    >
      <path d={path} fill="#000000" />
    </svg>
  );
}
