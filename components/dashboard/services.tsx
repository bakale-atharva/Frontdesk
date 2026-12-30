"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowDown, ArrowUp, Pencil, Plus, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AdminNotice } from "@/components/dashboard/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { CATEGORY_PRESETS } from "@/convex/lib/categories";
import {
  MAX_BUFFER_MIN,
  MAX_DURATION_MIN,
  MAX_NAME_LENGTH,
  MAX_SERVICE_DESCRIPTION_LENGTH,
  MIN_DURATION_MIN,
} from "@/convex/lib/constants";
import { errorMessage } from "@/lib/errors";
import {
  formatMinutes,
  formatPrice,
  majorInputToMinor,
  minorToMajorInput,
} from "@/lib/format";
import { cn } from "@/lib/utils";

export function ServicesManager() {
  const { business, isAdmin } = useWorkspace();
  const services = useQuery(api.services.list);
  const addSamples = useMutation(api.services.addSamples);
  const moveService = useMutation(api.services.move);
  const setActive = useMutation(api.services.setActive);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Doc<"services"> | null>(null);
  const [addingSamples, setAddingSamples] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const samples = CATEGORY_PRESETS[business.category].sampleServices;
  const existingNames = new Set(
    (services ?? []).map((service) => service.name.trim().toLowerCase()),
  );
  const samplesAllPresent =
    services !== undefined &&
    samples.every((sample) =>
      existingNames.has(sample.name.trim().toLowerCase()),
    );

  function openNew() {
    setEditing(null);
    setSheetOpen(true);
  }

  function openEdit(service: Doc<"services">) {
    setEditing(service);
    setSheetOpen(true);
  }

  async function handleAddSamples() {
    if (addingSamples || samplesAllPresent) return;
    setAddingSamples(true);
    try {
      const result = await addSamples({});
      if (result.added > 0) {
        toast.success(
          `Added ${result.added} sample service${result.added === 1 ? "" : "s"}`,
        );
      } else {
        toast.success("Sample services are already on your list");
      }
    } catch (cause) {
      toast.error(errorMessage(cause));
    } finally {
      setAddingSamples(false);
    }
  }

  async function handleMove(service: Doc<"services">, direction: "up" | "down") {
    if (movingId !== null) return;
    setMovingId(service._id);
    try {
      await moveService({ serviceId: service._id, direction });
    } catch (cause) {
      toast.error(errorMessage(cause));
    } finally {
      setMovingId(null);
    }
  }

  async function handleToggle(service: Doc<"services">) {
    if (togglingId !== null) return;
    setTogglingId(service._id);
    try {
      await setActive({ serviceId: service._id, active: !service.active });
      toast.success(
        service.active ? "Service deactivated" : "Service reactivated",
      );
    } catch (cause) {
      toast.error(errorMessage(cause));
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-8">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex max-w-2xl flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">Services</h1>
            <p className="leading-relaxed text-pretty text-muted-foreground">
              What customers can book, how long each visit takes and what it
              costs.
            </p>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={handleAddSamples}
                disabled={addingSamples || samplesAllPresent}
              >
                <Sparkles aria-hidden />
                {addingSamples
                  ? "Adding…"
                  : samplesAllPresent
                    ? "Samples added"
                    : "Add sample services"}
              </Button>
              <Button onClick={openNew}>
                <Plus aria-hidden />
                Add service
              </Button>
            </div>
          )}
        </header>

        {!isAdmin && <AdminNotice />}

        {services === undefined ? (
          <ServicesSkeleton />
        ) : services.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed bg-card/60 px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Sparkles aria-hidden className="size-5" />
            </div>
            <div className="max-w-sm">
              <h2 className="text-lg font-semibold tracking-tight">
                No services yet
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
                {isAdmin
                  ? `Add your first service, or start with the ${samples.length} sample services for your business type.`
                  : "An admin hasn't added any services yet."}
              </p>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {services.map((service, index) => (
              <li
                key={service._id}
                className={cn(
                  "rounded-3xl border bg-card p-5 sm:p-6",
                  !service.active && "bg-card/60",
                )}
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  <div className="flex shrink-0 items-center gap-1 sm:flex-col">
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Move ${service.name} up`}
                        disabled={index === 0 || movingId !== null}
                        onClick={() => handleMove(service, "up")}
                      >
                        <ArrowUp aria-hidden />
                      </Button>
                    )}
                    <span className="w-6 text-center font-mono text-xs text-muted-foreground tabular-nums">
                      {index + 1}
                    </span>
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Move ${service.name} down`}
                        disabled={
                          index === services.length - 1 || movingId !== null
                        }
                        onClick={() => handleMove(service, "down")}
                      >
                        <ArrowDown aria-hidden />
                      </Button>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2
                        className={cn(
                          "text-lg font-semibold tracking-tight break-words",
                          !service.active && "text-muted-foreground",
                        )}
                      >
                        {service.name}
                      </h2>
                      {!service.active && (
                        <Badge variant="secondary">Inactive</Badge>
                      )}
                    </div>
                    {service.description !== "" && (
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {service.description}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground tabular-nums">
                        {formatMinutes(service.durationMin)}
                      </span>
                      <span aria-hidden>·</span>
                      <span>
                        {service.bufferMin > 0
                          ? `${service.bufferMin} min buffer`
                          : "No buffer"}
                      </span>
                      <span aria-hidden>·</span>
                      <span className="font-medium text-foreground tabular-nums">
                        {formatPrice(service.priceMinor, business.currency)}
                      </span>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(service)}
                      >
                        <Pencil aria-hidden />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={togglingId !== null}
                        onClick={() => handleToggle(service)}
                      >
                        {service.active ? "Deactivate" : "Reactivate"}
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open);
          if (!open) setEditing(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full overflow-y-auto sm:max-w-md"
        >
          <SheetHeader className="p-6 pb-2">
            <SheetTitle>{editing ? "Edit service" : "Add service"}</SheetTitle>
            <SheetDescription>
              {editing
                ? "Update how this service is shown and booked."
                : "Add something customers can book."}
            </SheetDescription>
          </SheetHeader>
          <div className="px-6 pb-6">
            <ServiceForm
              key={editing?._id ?? "new"}
              service={editing}
              currency={business.currency}
              onDone={() => {
                setSheetOpen(false);
                setEditing(null);
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function ServicesSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading services" className="flex flex-col gap-4">
      {[0, 1, 2].map((item) => (
        <Skeleton key={item} className="h-32 w-full rounded-3xl" />
      ))}
    </div>
  );
}

function ServiceForm({
  service,
  currency,
  onDone,
}: {
  service: Doc<"services"> | null;
  currency: string;
  onDone: () => void;
}) {
  const create = useMutation(api.services.create);
  const update = useMutation(api.services.update);
  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [duration, setDuration] = useState(String(service?.durationMin ?? 30));
  const [buffer, setBuffer] = useState(String(service?.bufferMin ?? 0));
  const [price, setPrice] = useState(
    service ? minorToMajorInput(service.priceMinor, currency) : "0.00",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    const trimmedName = name.trim();
    if (trimmedName === "") {
      setError("Service name can't be empty.");
      return;
    }
    const durationMin = Number(duration);
    if (
      !Number.isInteger(durationMin) ||
      durationMin < MIN_DURATION_MIN ||
      durationMin > MAX_DURATION_MIN
    ) {
      setError(
        `Duration must be a whole number between ${MIN_DURATION_MIN} and ${MAX_DURATION_MIN} minutes.`,
      );
      return;
    }
    const bufferMin = Number(buffer);
    if (!Number.isInteger(bufferMin) || bufferMin < 0 || bufferMin > MAX_BUFFER_MIN) {
      setError(
        `Buffer must be a whole number between 0 and ${MAX_BUFFER_MIN} minutes.`,
      );
      return;
    }
    const priceMinor = majorInputToMinor(price, currency);
    if (priceMinor === null) {
      setError("Enter a price of 0 or more.");
      return;
    }
    setSaving(true);
    try {
      if (service) {
        await update({
          serviceId: service._id,
          name: trimmedName,
          description,
          durationMin,
          bufferMin,
          priceMinor,
        });
        toast.success("Service updated");
      } else {
        await create({
          name: trimmedName,
          description,
          durationMin,
          bufferMin,
          priceMinor,
        });
        toast.success("Service added");
      }
      onDone();
    } catch (cause) {
      setError(errorMessage(cause));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="service-name">Name</FieldLabel>
          <Input
            id="service-name"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            placeholder="Haircut"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="service-description">
            Description (optional)
          </FieldLabel>
          <Textarea
            id="service-description"
            value={description}
            maxLength={MAX_SERVICE_DESCRIPTION_LENGTH}
            placeholder="What's included in the visit."
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="service-duration">Duration (min)</FieldLabel>
            <Input
              id="service-duration"
              type="number"
              inputMode="numeric"
              min={MIN_DURATION_MIN}
              max={MAX_DURATION_MIN}
              step={1}
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="service-buffer">Buffer (min)</FieldLabel>
            <Input
              id="service-buffer"
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_BUFFER_MIN}
              step={1}
              value={buffer}
              onChange={(event) => setBuffer(event.target.value)}
            />
            <FieldDescription>Time to reset after the visit.</FieldDescription>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="service-price">Price ({currency})</FieldLabel>
          <Input
            id="service-price"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </Field>
        {error !== null && <FieldError>{error}</FieldError>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : service ? "Save changes" : "Add service"}
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
