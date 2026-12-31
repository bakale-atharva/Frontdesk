"use client";

import { useMutation, useQuery } from "convex/react";
import {
  ArrowDown,
  ArrowUp,
  Pencil,
  Plus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AdminNotice } from "@/components/dashboard/section";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  MAX_NAME_LENGTH,
  MAX_STAFF_BIO_LENGTH,
  MAX_STAFF_TITLE_LENGTH,
} from "@/convex/lib/constants";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

export function TeamManager() {
  const { business, isAdmin } = useWorkspace();
  const team = useQuery(api.team.list);
  const services = useQuery(api.services.list);
  const moveStaff = useMutation(api.team.move);
  const setActive = useMutation(api.team.setActive);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Doc<"staff"> | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const singular = business.terms.staff;
  const plural = business.terms.staffPlural;

  /** In the order the services page shows them. */
  function servicesOf(staffId: Id<"staff">) {
    const offered = new Set(
      team?.assignments
        .filter((row) => row.staffId === staffId)
        .map((row) => row.serviceId),
    );
    return (services ?? []).filter((service) => offered.has(service._id));
  }

  function openNew() {
    setEditing(null);
    setSheetOpen(true);
  }

  function openEdit(person: Doc<"staff">) {
    setEditing(person);
    setSheetOpen(true);
  }

  async function handleMove(person: Doc<"staff">, direction: "up" | "down") {
    if (movingId !== null) return;
    setMovingId(person._id);
    try {
      await moveStaff({ staffId: person._id, direction });
    } catch (cause) {
      toast.error(errorMessage(cause));
    } finally {
      setMovingId(null);
    }
  }

  async function handleToggle(person: Doc<"staff">) {
    if (togglingId !== null) return;
    setTogglingId(person._id);
    try {
      await setActive({ staffId: person._id, active: !person.active });
      toast.success(
        person.active
          ? `${singular} deactivated`
          : `${singular} reactivated`,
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
            <h1 className="text-3xl font-semibold tracking-tight">Team</h1>
            <p className="leading-relaxed text-pretty text-muted-foreground">
              The people customers can book, and the services each one offers.
            </p>
          </div>
          {isAdmin && (
            <Button onClick={openNew} disabled={services === undefined}>
              <Plus aria-hidden />
              Add {singular.toLowerCase()}
            </Button>
          )}
        </header>

        {!isAdmin && <AdminNotice />}

        {isAdmin && services !== undefined && services.length === 0 && (
          <div className="flex flex-col gap-4 rounded-3xl border border-dashed bg-card/60 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold tracking-tight">
                Add a service first
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Each {singular.toLowerCase()} is linked to the services they can
                take.
              </p>
            </div>
            <Link
              href="/dashboard/services"
              className={cn(buttonVariants({ variant: "outline" }), "shrink-0")}
            >
              Go to services
            </Link>
          </div>
        )}

        {team === undefined || services === undefined ? (
          <TeamSkeleton />
        ) : team.staff.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed bg-card/60 px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Users aria-hidden className="size-5" />
            </div>
            <div className="max-w-sm">
              <h2 className="text-lg font-semibold tracking-tight">
                No {plural.toLowerCase()} yet
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
                {isAdmin
                  ? `Add your ${plural.toLowerCase()} and choose which services each one offers.`
                  : `An admin hasn't added any ${plural.toLowerCase()} yet.`}
              </p>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {team.staff.map((person, index) => {
              const offered = servicesOf(person._id);
              return (
                <li
                  key={person._id}
                  className={cn(
                    "rounded-3xl border bg-card p-5 sm:p-6",
                    !person.active && "bg-card/60",
                  )}
                >
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                    <div className="flex shrink-0 items-center gap-1 sm:flex-col">
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Move ${person.name} up`}
                          disabled={index === 0 || movingId !== null}
                          onClick={() => handleMove(person, "up")}
                        >
                          <ArrowUp aria-hidden />
                        </Button>
                      )}
                      <span className="flex size-9 items-center justify-center rounded-full bg-accent font-serif text-sm font-medium text-accent-foreground">
                        {initials(person.name)}
                      </span>
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Move ${person.name} down`}
                          disabled={
                            index === team.staff.length - 1 || movingId !== null
                          }
                          onClick={() => handleMove(person, "down")}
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
                            !person.active && "text-muted-foreground",
                          )}
                        >
                          {person.name}
                        </h2>
                        {person.title !== "" && (
                          <span className="text-sm text-muted-foreground">
                            {person.title}
                          </span>
                        )}
                        {!person.active && (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </div>
                      {person.bio !== "" && (
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                          {person.bio}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {offered.length === 0 ? (
                          <span className="text-sm text-muted-foreground">
                            No services assigned yet
                          </span>
                        ) : (
                          offered.map((service) => (
                            <Badge key={service._id} variant="outline">
                              {service.name}
                              {!service.active && " (inactive)"}
                            </Badge>
                          ))
                        )}
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(person)}
                        >
                          <Pencil aria-hidden />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={togglingId !== null}
                          onClick={() => handleToggle(person)}
                        >
                          {person.active ? "Deactivate" : "Reactivate"}
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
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
            <SheetTitle>
              {editing ? `Edit ${singular.toLowerCase()}` : `Add ${singular.toLowerCase()}`}
            </SheetTitle>
            <SheetDescription>
              {editing
                ? "Update their details and the services they offer."
                : "Add someone customers can book."}
            </SheetDescription>
          </SheetHeader>
          <div className="px-6 pb-6">
            <StaffForm
              key={editing?._id ?? "new"}
              person={editing}
              services={services ?? []}
              offered={editing ? servicesOf(editing._id) : []}
              singular={singular}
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

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

function TeamSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading team" className="flex flex-col gap-4">
      {[0, 1].map((item) => (
        <Skeleton key={item} className="h-36 w-full rounded-3xl" />
      ))}
    </div>
  );
}

function StaffForm({
  person,
  services,
  offered,
  singular,
  onDone,
}: {
  person: Doc<"staff"> | null;
  services: Doc<"services">[];
  offered: Doc<"services">[];
  singular: string;
  onDone: () => void;
}) {
  const create = useMutation(api.team.create);
  const update = useMutation(api.team.update);
  const [name, setName] = useState(person?.name ?? "");
  const [title, setTitle] = useState(person?.title ?? "");
  const [bio, setBio] = useState(person?.bio ?? "");
  const [serviceIds, setServiceIds] = useState(() =>
    offered.map((service) => service._id),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleService(serviceId: Id<"services">, checked: boolean) {
    setServiceIds((current) =>
      checked
        ? [...current, serviceId]
        : current.filter((id) => id !== serviceId),
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    if (name.trim() === "") {
      setError("Name can't be empty.");
      return;
    }
    setSaving(true);
    try {
      if (person) {
        await update({
          staffId: person._id,
          name,
          title,
          bio,
          serviceIds,
        });
        toast.success(`${singular} updated`);
      } else {
        await create({ name, title, bio, serviceIds });
        toast.success(`${singular} added`);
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
          <FieldLabel htmlFor="staff-name">Name</FieldLabel>
          <Input
            id="staff-name"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            placeholder="Ana Rivera"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="staff-title">Title (optional)</FieldLabel>
          <Input
            id="staff-title"
            value={title}
            maxLength={MAX_STAFF_TITLE_LENGTH}
            placeholder="Senior stylist"
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="staff-bio">Bio (optional)</FieldLabel>
          <Textarea
            id="staff-bio"
            value={bio}
            maxLength={MAX_STAFF_BIO_LENGTH}
            placeholder="A short introduction for customers."
            onChange={(event) => setBio(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel>Services offered</FieldLabel>
          {services.length === 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              No services yet.{" "}
              <Link
                href="/dashboard/services"
                className="text-foreground underline underline-offset-4"
              >
                Add services
              </Link>{" "}
              first, then choose which ones they offer.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5 rounded-2xl border p-2">
              {services.map((service) => {
                const checked = serviceIds.includes(service._id);
                return (
                  <label
                    key={service._id}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-muted has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) =>
                        toggleService(service._id, event.target.checked)
                      }
                      className="size-4 shrink-0 accent-primary"
                    />
                    <span className="min-w-0 flex-1 break-words">
                      {service.name}
                    </span>
                    {!service.active && (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </label>
                );
              })}
            </div>
          )}
          <FieldDescription>
            Customers can only book this person for the services you tick.
          </FieldDescription>
        </Field>
        {error !== null && <FieldError>{error}</FieldError>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving}>
            {saving
              ? "Saving…"
              : person
                ? "Save changes"
                : `Add ${singular.toLowerCase()}`}
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
