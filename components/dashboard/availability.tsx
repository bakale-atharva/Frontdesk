"use client";

import { useMutation, useQuery } from "convex/react";
import { Copy, Plus, X } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AdminNotice, Panel } from "@/components/dashboard/section";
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
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/workspace/workspace-gate";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import {
  dateStringInZone,
  localDateTimeToUtc,
  parseDateString,
  timeZoneOffsetMinutes,
  weeklyRangesProblem,
  type WeeklyRange,
} from "@/convex/lib/availability";
import {
  DAY_MINUTES,
  MAX_RANGES_PER_DAY,
  MAX_TIME_OFF_REASON_LENGTH,
  WEEKDAY_NAMES,
  WEEKDAY_ORDER,
} from "@/convex/lib/constants";
import { QUARTER_HOURS, STANDARD_DAY } from "@/lib/constants";
import { errorMessage } from "@/lib/errors";
import {
  formatClockInZone,
  formatDateOnlyInZone,
  formatDateTimeRange,
  formatMinutes,
  formatTime,
} from "@/lib/format";
import { cn } from "@/lib/utils";

export function AvailabilityManager() {
  const { business, isAdmin } = useWorkspace();
  const team = useQuery(api.team.list);
  const services = useQuery(api.services.list);
  const availability = useQuery(api.availability.list);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex max-w-2xl flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Availability</h1>
        <p className="leading-relaxed text-pretty text-muted-foreground">
          Opening hours, breaks, time off, and a preview of the times customers
          can book.
        </p>
      </header>

      {!isAdmin && <AdminNotice />}

      {team === undefined ||
      services === undefined ||
      availability === undefined ? (
        <AvailabilitySkeleton />
      ) : (
        <>
          <WeeklyHoursPanel
            staff={team.staff}
            weeklyHours={availability.weeklyHours}
            timeZone={business.timezone}
            isAdmin={isAdmin}
          />
          <TimeOffPanel
            staff={team.staff}
            timeOff={availability.timeOff}
            timeZone={business.timezone}
            isAdmin={isAdmin}
          />
          <PreviewPanel
            staff={team.staff}
            assignments={team.assignments}
            services={services}
            isAdmin={isAdmin}
          />
        </>
      )}
    </div>
  );
}

function AvailabilitySkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading availability"
      className="flex flex-col gap-8"
    >
      {[0, 1, 2].map((item) => (
        <Skeleton key={item} className="h-80 w-full rounded-3xl" />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Weekly hours                                                               */
/* -------------------------------------------------------------------------- */

function WeeklyHoursPanel({
  staff,
  weeklyHours,
  timeZone,
  isAdmin,
}: {
  staff: Doc<"staff">[];
  weeklyHours: Doc<"weeklyHours">[];
  timeZone: string;
  isAdmin: boolean;
}) {
  const [selectedId, setSelectedId] = useState(staff[0]?._id);
  const selected = staff.find((person) => person._id === selectedId) ?? staff[0];

  return (
    <Panel
      title="Weekly hours"
      description={`When each person works, in ${timeZone}. A gap between two ranges is a break.`}
    >
      {selected === undefined ? (
        <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed p-6">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Add someone to your team first, then set the hours they work each
            week.
          </p>
          {isAdmin && (
            <Link
              href="/dashboard/team"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Go to team
            </Link>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {staff.length > 1 && (
            <Field>
              <FieldLabel htmlFor="hours-staff">Team member</FieldLabel>
              <NativeSelect
                id="hours-staff"
                className="w-full"
                value={selected._id}
                onChange={(event) =>
                  setSelectedId(
                    staff.find((person) => person._id === event.target.value)
                      ?._id ?? selected._id,
                  )
                }
              >
                {staff.map((person) => (
                  <NativeSelectOption key={person._id} value={person._id}>
                    {person.name}
                    {person.active ? "" : " (inactive)"}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          )}
          <WeeklyHoursForm
            key={selected._id}
            staffId={selected._id}
            savedRanges={weeklyHours.filter(
              (row) => row.staffId === selected._id,
            )}
            timeZone={timeZone}
            isAdmin={isAdmin}
          />
        </div>
      )}
    </Panel>
  );
}

/** One list of ranges per weekday, indexed like `Date.getDay()`. */
function groupByDay(saved: WeeklyRange[]) {
  return WEEKDAY_NAMES.map((_, weekday) =>
    saved
      .filter((row) => row.weekday === weekday)
      .map(({ startMin, endMin }) => ({ weekday, startMin, endMin }))
      .sort((a, b) => a.startMin - b.startMin),
  );
}

function rangesSignature(ranges: WeeklyRange[]): string {
  return JSON.stringify(
    [...ranges]
      .sort(
        (a, b) =>
          a.weekday - b.weekday ||
          a.startMin - b.startMin ||
          a.endMin - b.endMin,
      )
      .map((range) => [range.weekday, range.startMin, range.endMin]),
  );
}

function timeOptions(current: number, edge: "start" | "end"): number[] {
  const values = new Set(
    QUARTER_HOURS.filter((value) =>
      edge === "start" ? value < DAY_MINUTES : value > 0,
    ),
  );
  values.add(current);
  return [...values].sort((a, b) => a - b);
}

function nextRangeFor(weekday: number, ranges: WeeklyRange[]) {
  if (ranges.length === 0) return { weekday, ...STANDARD_DAY };
  const latestEnd = Math.max(...ranges.map((range) => range.endMin));
  const startMin = Math.ceil((latestEnd + 30) / 15) * 15;
  if (startMin >= DAY_MINUTES) return null;
  return { weekday, startMin, endMin: Math.min(startMin + 60, DAY_MINUTES) };
}

function WeeklyHoursForm({
  staffId,
  savedRanges,
  timeZone,
  isAdmin,
}: {
  staffId: Doc<"staff">["_id"];
  savedRanges: Doc<"weeklyHours">[];
  timeZone: string;
  isAdmin: boolean;
}) {
  const setWeeklyHours = useMutation(api.availability.setWeeklyHours);
  const [draft, setDraft] = useState(() => groupByDay(savedRanges));
  const [copySource, setCopySource] = useState<number | null>(null);
  const [copyTargets, setCopyTargets] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ranges = draft.flat();
  const problem = weeklyRangesProblem(ranges);
  const dirty = rangesSignature(ranges) !== rangesSignature(savedRanges);
  const canSave = isAdmin && dirty && problem === null;

  function updateDay(
    weekday: number,
    change: (ranges: WeeklyRange[]) => WeeklyRange[],
  ) {
    setDraft((previous) => {
      const next = previous.map((day) =>
        day.map((range) => ({ ...range })),
      );
      next[weekday] = change(next[weekday]);
      return next;
    });
    setError(null);
  }

  function addRange(weekday: number) {
    updateDay(weekday, (day) => {
      if (day.length >= MAX_RANGES_PER_DAY) return day;
      const next = nextRangeFor(weekday, day);
      if (next === null) return day;
      return [...day, next];
    });
  }

  function removeRange(weekday: number, index: number) {
    updateDay(weekday, (day) => day.filter((_, position) => position !== index));
  }

  function changeRange(
    weekday: number,
    index: number,
    field: "startMin" | "endMin",
    value: number,
  ) {
    updateDay(weekday, (day) =>
      day.map((range, position) =>
        position === index ? { ...range, [field]: value } : range,
      ),
    );
  }

  function applyStandardWeek() {
    setDraft(
      WEEKDAY_NAMES.map((_, weekday) =>
        weekday >= 1 && weekday <= 5 ? [{ weekday, ...STANDARD_DAY }] : [],
      ),
    );
    setError(null);
  }

  function toggleCopyTarget(weekday: number, checked: boolean) {
    setCopyTargets((current) =>
      checked
        ? [...current, weekday]
        : current.filter((day) => day !== weekday),
    );
  }

  function applyCopy() {
    if (copySource === null || copyTargets.length === 0) return;
    const source = draft[copySource];
    setDraft(
      draft.map((day, weekday) =>
        copyTargets.includes(weekday)
          ? source.map((range) => ({ ...range, weekday }))
          : day,
      ),
    );
    setCopySource(null);
    setCopyTargets([]);
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || !canSave) return;
    setSaving(true);
    setError(null);
    try {
      await setWeeklyHours({ staffId, ranges });
      toast.success("Weekly hours saved");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {isAdmin && ranges.length === 0 && (
        <div className="flex flex-col gap-3 rounded-2xl bg-muted/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Start from a standard Monday to Friday week?
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={applyStandardWeek}
          >
            Use standard week
          </Button>
        </div>
      )}

      <div className="rounded-2xl border px-4 sm:px-5">
        {WEEKDAY_ORDER.map((weekday) => {
          const dayRanges = draft[weekday];
          const next = nextRangeFor(weekday, dayRanges);
          const canAdd =
            isAdmin &&
            dayRanges.length < MAX_RANGES_PER_DAY &&
            next !== null;
          return (
            <div
              key={weekday}
              className="flex flex-col gap-3 border-b py-4 last:border-b-0 sm:flex-row sm:items-start sm:gap-4"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 sm:w-28 sm:pt-2">
                <span className="text-sm font-medium">
                  {WEEKDAY_NAMES[weekday]}
                </span>
                {isAdmin && dayRanges.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="sm:hidden"
                    aria-label={`Copy ${WEEKDAY_NAMES[weekday]} hours to other days`}
                    onClick={() => {
                      setCopySource(weekday);
                      setCopyTargets([]);
                    }}
                  >
                    <Copy aria-hidden />
                  </Button>
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {dayRanges.length === 0 ? (
                  <p className="py-2 text-sm text-muted-foreground">
                    Closed
                  </p>
                ) : (
                  dayRanges.map((range, index) => (
                    <div
                      key={index}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <NativeSelect
                        aria-label={`${WEEKDAY_NAMES[weekday]} range ${index + 1} start time`}
                        value={range.startMin}
                        disabled={!isAdmin}
                        onChange={(event) =>
                          changeRange(
                            weekday,
                            index,
                            "startMin",
                            Number(event.target.value),
                          )
                        }
                        className="w-[5.75rem] [&_select]:h-10 [&_select]:pr-8 [&_select]:pl-3 [&_select]:text-sm [&_svg]:right-2.5 [&_svg]:size-3.5"
                      >
                        {timeOptions(range.startMin, "start").map((value) => (
                          <NativeSelectOption key={value} value={value}>
                            {formatTime(value)}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                      <span className="text-sm text-muted-foreground">to</span>
                      <NativeSelect
                        aria-label={`${WEEKDAY_NAMES[weekday]} range ${index + 1} end time`}
                        value={range.endMin}
                        disabled={!isAdmin}
                        onChange={(event) =>
                          changeRange(
                            weekday,
                            index,
                            "endMin",
                            Number(event.target.value),
                          )
                        }
                        className="w-[5.75rem] [&_select]:h-10 [&_select]:pr-8 [&_select]:pl-3 [&_select]:text-sm [&_svg]:right-2.5 [&_svg]:size-3.5"
                      >
                        {timeOptions(range.endMin, "end").map((value) => (
                          <NativeSelectOption key={value} value={value}>
                            {formatTime(value)}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                      {isAdmin && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${WEEKDAY_NAMES[weekday]} range ${index + 1}`}
                          onClick={() => removeRange(weekday, index)}
                        >
                          <X aria-hidden />
                        </Button>
                      )}
                    </div>
                  ))
                )}

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-1">
                    {canAdd && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => addRange(weekday)}
                      >
                        <Plus aria-hidden />
                        {dayRanges.length === 0
                          ? "Add hours"
                          : "Add another range"}
                      </Button>
                    )}
                    {dayRanges.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="hidden sm:inline-flex"
                        onClick={() => {
                          setCopySource(
                            copySource === weekday ? null : weekday,
                          );
                          setCopyTargets([]);
                        }}
                      >
                        <Copy aria-hidden />
                        Copy to days
                      </Button>
                    )}
                  </div>
                )}

                {isAdmin && copySource === weekday && (
                  <div className="mt-1 flex flex-col gap-3 rounded-2xl bg-muted/60 p-3.5">
                    <p className="text-sm font-medium">
                      Copy {WEEKDAY_NAMES[weekday]} hours to
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {WEEKDAY_ORDER.filter((day) => day !== weekday).map(
                        (day) => (
                          <label
                            key={day}
                            className="flex cursor-pointer items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={copyTargets.includes(day)}
                              onChange={(event) =>
                                toggleCopyTarget(day, event.target.checked)
                              }
                              className="size-3.5 accent-primary"
                            />
                            {WEEKDAY_NAMES[day].slice(0, 3)}
                          </label>
                        ),
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={copyTargets.length === 0}
                        onClick={applyCopy}
                      >
                        Copy
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setCopySource(null);
                          setCopyTargets([]);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {problem !== null && <FieldError>{problem}</FieldError>}
      {error !== null && <FieldError>{error}</FieldError>}

      {isAdmin && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={saving || !canSave}>
            {saving ? "Saving…" : "Save weekly hours"}
          </Button>
          {!dirty && ranges.length > 0 && problem === null && (
            <span className="text-sm text-muted-foreground">
              Hours saved
            </span>
          )}
          {dirty && problem === null && (
            <span className="text-sm text-muted-foreground">
              Unsaved changes
            </span>
          )}
        </div>
      )}
      {!isAdmin && (
        <FieldDescription>
          Times are in {timeZone}. Only an admin can change working hours.
        </FieldDescription>
      )}
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Time off                                                                   */
/* -------------------------------------------------------------------------- */

function defaultTimeOffForm(timeZone: string) {
  const today = dateStringInZone(Date.now(), timeZone);
  return { from: `${today}T09:00`, to: `${today}T17:00` };
}

function TimeOffPanel({
  staff,
  timeOff,
  timeZone,
  isAdmin,
}: {
  staff: Doc<"staff">[];
  timeOff: Doc<"timeOff">[];
  timeZone: string;
  isAdmin: boolean;
}) {
  const addTimeOff = useMutation(api.availability.addTimeOff);
  const removeTimeOff = useMutation(api.availability.removeTimeOff);
  const [initial] = useState(() => defaultTimeOffForm(timeZone));
  const [who, setWho] = useState<Doc<"staff">["_id"] | null>(null);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sorted = [...timeOff].sort((a, b) => a.startsAt - b.startsAt);
  const staffById = new Map(staff.map((person) => [person._id, person]));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || !isAdmin) return;
    setError(null);
    const startsAt = localDateTimeToUtc(timeZone, from, "start");
    const endsAt = localDateTimeToUtc(timeZone, to, "end");
    if (startsAt === null || endsAt === null) {
      setError("Choose a valid start and end time.");
      return;
    }
    if (endsAt <= startsAt) {
      setError("The end time must be after the start time.");
      return;
    }
    setSaving(true);
    try {
      await addTimeOff({
        staffId: who,
        startsAt,
        endsAt,
        reason,
      });
      toast.success("Time off added");
      setReason("");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(row: Doc<"timeOff">) {
    if (removingId !== null) return;
    setRemovingId(row._id);
    try {
      await removeTimeOff({ timeOffId: row._id });
      toast.success("Time off removed");
    } catch (cause) {
      toast.error(errorMessage(cause));
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Panel
      title="Time off"
      description={`Personal leave and whole-business closures, in ${timeZone}.`}
    >
      <div className="flex flex-col gap-8">
        {isAdmin && (
          <form onSubmit={handleSubmit}>
            <FieldGroup className="gap-6">
              <Field>
                <FieldLabel htmlFor="time-off-who">Who</FieldLabel>
                <NativeSelect
                  id="time-off-who"
                  className="w-full"
                  value={who ?? ""}
                  onChange={(event) =>
                    setWho(
                      staff.find((person) => person._id === event.target.value)
                        ?._id ?? null,
                    )
                  }
                >
                  <NativeSelectOption value="">
                    Everyone (business closed)
                  </NativeSelectOption>
                  {staff.map((person) => (
                    <NativeSelectOption key={person._id} value={person._id}>
                      {person.name}
                      {person.active ? "" : " (inactive)"}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="time-off-from">
                    From ({timeZone})
                  </FieldLabel>
                  <Input
                    id="time-off-from"
                    type="datetime-local"
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="time-off-to">
                    To ({timeZone})
                  </FieldLabel>
                  <Input
                    id="time-off-to"
                    type="datetime-local"
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="time-off-reason">
                  Reason (optional)
                </FieldLabel>
                <Input
                  id="time-off-reason"
                  value={reason}
                  maxLength={MAX_TIME_OFF_REASON_LENGTH}
                  placeholder="Holiday, training, dentist…"
                  onChange={(event) => setReason(event.target.value)}
                />
              </Field>
              {error !== null && <FieldError>{error}</FieldError>}
              <Button type="submit" className="self-start" disabled={saving}>
                {saving ? "Adding…" : "Add time off"}
              </Button>
            </FieldGroup>
          </form>
        )}

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">Scheduled time off</h3>
          {sorted.length === 0 ? (
            <p className="rounded-2xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              No time off scheduled.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {sorted.map((row) => {
                const person =
                  row.staffId === null ? null : staffById.get(row.staffId);
                return (
                  <li
                    key={row._id}
                    className="flex flex-col gap-2 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">
                          {row.staffId === null
                            ? "Everyone"
                            : (person?.name ?? "Former team member")}
                        </span>
                        {row.staffId === null && (
                          <Badge variant="secondary">Business closed</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatDateTimeRange(
                          row.startsAt,
                          row.endsAt,
                          timeZone,
                        )}
                      </p>
                      {row.reason !== "" && (
                        <p className="mt-1 text-sm break-words text-muted-foreground">
                          {row.reason}
                        </p>
                      )}
                    </div>
                    {isAdmin && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="self-start sm:self-auto"
                        disabled={removingId !== null}
                        onClick={() => handleRemove(row)}
                      >
                        {removingId === row._id ? "Removing…" : "Remove"}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Preview                                                                    */
/* -------------------------------------------------------------------------- */

function visitorTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function formatUtcOffset(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / 60);
  const rest = absolute % 60;
  return `UTC${sign}${hours}${rest === 0 ? "" : `:${String(rest).padStart(2, "0")}`}`;
}

function PreviewPanel({
  staff,
  assignments,
  services,
  isAdmin,
}: {
  staff: Doc<"staff">[];
  assignments: Doc<"staffServices">[];
  services: Doc<"services">[];
  isAdmin: boolean;
}) {
  const { business } = useWorkspace();
  const activeServices = services.filter((service) => service.active);
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState(() =>
    dateStringInZone(Date.now(), business.timezone),
  );
  const [staffId, setStaffId] = useState("");
  const [zone] = useState(visitorTimeZone);

  const selectedService =
    activeServices.find((service) => service._id === serviceId) ??
    activeServices[0];
  const eligibleStaff =
    selectedService === undefined
      ? []
      : staff.filter(
          (person) =>
            person.active &&
            assignments.some(
              (row) =>
                row.staffId === person._id &&
                row.serviceId === selectedService._id,
            ),
        );
  const selectedStaff = eligibleStaff.find((person) => person._id === staffId);
  const dateValid = parseDateString(date) !== null;

  const slots = useQuery(
    api.availability.preview,
    selectedService !== undefined && dateValid
      ? {
          date,
          serviceId: selectedService._id,
          staffId: selectedStaff?._id ?? null,
        }
      : "skip",
  );

  const parsedDate = dateValid ? parseDateString(date) : null;
  const dateLabel = parsedDate
    ? formatDateOnlyInZone(
        Date.UTC(parsedDate.year, parsedDate.monthIndex, parsedDate.day),
        "UTC",
      )
    : "";

  // Compare clocks, not names: Asia/Kolkata and Asia/Calcutta are one zone.
  const sampleTimes =
    slots !== undefined && slots.length > 0
      ? slots.map((slot) => slot.startsAt)
      : parsedDate
        ? [Date.UTC(parsedDate.year, parsedDate.monthIndex, parsedDate.day, 12)]
        : [];
  const visitorDiffers = sampleTimes.some(
    (ms) =>
      timeZoneOffsetMinutes(ms, zone) !==
      timeZoneOffsetMinutes(ms, business.timezone),
  );

  const clockCounts = new Map<string, number>();
  for (const slot of slots ?? []) {
    const label = formatClockInZone(slot.startsAt, business.timezone);
    clockCounts.set(label, (clockCounts.get(label) ?? 0) + 1);
  }

  return (
    <Panel
      title="Preview availability"
      description="What a customer would see for one day, using your weekly hours, time off and booking rules."
    >
      {activeServices.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed p-6">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Add an active service first, then preview the times it can be
            booked.
          </p>
          {isAdmin && (
            <Link
              href="/dashboard/services"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Go to services
            </Link>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-x-5 gap-y-6 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="preview-date">Date</FieldLabel>
              <Input
                id="preview-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="preview-service">Service</FieldLabel>
              <NativeSelect
                id="preview-service"
                className="w-full"
                value={selectedService?._id ?? ""}
                onChange={(event) => setServiceId(event.target.value)}
              >
                {activeServices.map((service) => (
                  <NativeSelectOption key={service._id} value={service._id}>
                    {service.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="preview-staff">Team member</FieldLabel>
              <NativeSelect
                id="preview-staff"
                className="w-full"
                value={selectedStaff?._id ?? ""}
                onChange={(event) => setStaffId(event.target.value)}
              >
                <NativeSelectOption value="">Anyone available</NativeSelectOption>
                {eligibleStaff.map((person) => (
                  <NativeSelectOption key={person._id} value={person._id}>
                    {person.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Start times every {formatMinutes(business.rules.slotStepMin)}.
            {business.rules.minNoticeMin > 0
              ? ` Book at least ${formatMinutes(business.rules.minNoticeMin)} ahead.`
              : " No minimum notice."}{" "}
            Up to {business.rules.maxAdvanceDays} days ahead.
          </p>

          <div className="flex flex-col gap-4 border-t pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium">
                {selectedService && dateLabel !== ""
                  ? `${selectedService.name} · ${dateLabel}`
                  : "Choose a date and service"}
              </p>
              <p className="text-xs text-muted-foreground">
                Times in {business.timezone}
                {visitorDiffers ? ` · Yours: ${zone}` : ""}
              </p>
            </div>

            {eligibleStaff.length === 0 ? (
              <p className="rounded-2xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                No active team members offer {selectedService?.name}. Assign
                this service on the Team page.
              </p>
            ) : slots === undefined ? (
              <div
                aria-busy="true"
                aria-label="Checking availability"
                className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
              >
                {[0, 1, 2].map((item) => (
                  <Skeleton key={item} className="h-20 w-full rounded-2xl" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <p className="rounded-2xl border border-dashed px-4 py-6 text-center text-sm leading-relaxed text-muted-foreground">
                No times available on this day. Check weekly hours, time off and
                booking rules.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {slots.map((slot) => {
                  const businessStart = formatClockInZone(
                    slot.startsAt,
                    business.timezone,
                  );
                  const businessEnd = formatClockInZone(
                    slot.endsAt,
                    business.timezone,
                  );
                  const visitorClock = formatClockInZone(slot.startsAt, zone);
                  const showVisitor = visitorClock !== businessStart;
                  const duplicate =
                    (clockCounts.get(businessStart) ?? 0) > 1;
                  const offset = formatUtcOffset(
                    timeZoneOffsetMinutes(slot.startsAt, business.timezone),
                  );
                  const names = slot.staff
                    .map((person) => person.name)
                    .join(" · ");
                  return (
                    <article
                      key={slot.startsAt}
                      aria-label={`${businessStart} to ${businessEnd} in ${business.timezone}${showVisitor ? `, ${visitorClock} your time` : ""}, with ${names}`}
                      title={`${businessStart} – ${businessEnd} (${duplicate ? offset : business.timezone})`}
                      className="flex flex-col gap-1 rounded-2xl border bg-background px-4 py-3"
                    >
                      <div className="flex flex-wrap items-baseline gap-x-1.5">
                        <span className="text-base font-semibold tabular-nums">
                          {businessStart}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          – {businessEnd}
                        </span>
                        {duplicate && (
                          <span className="ml-auto text-[11px] font-medium text-muted-foreground tabular-nums">
                            {offset}
                          </span>
                        )}
                      </div>
                      {showVisitor && (
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {visitorClock} your time
                        </span>
                      )}
                      <span className="text-xs break-words text-muted-foreground">
                        {names}
                      </span>
                    </article>
                  );
                })}
              </div>
            )}

            {slots !== undefined && slots.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {slots.length} time
                {slots.length === 1 ? "" : "s"} available
                {selectedService !== undefined
                  ? ` · ${formatMinutes(selectedService.durationMin)} visit${
                      selectedService.bufferMin > 0
                        ? `, ${selectedService.bufferMin} min buffer`
                        : ""
                    }`
                  : ""}
              </p>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
