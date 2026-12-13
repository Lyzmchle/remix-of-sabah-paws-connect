// Pure rules shared by the owner and business screens.

export type VaccineState = "overdue" | "due_soon" | "up_to_date" | "none";

/** A vaccination counts as "Due soon" when its next dose is within this many days. */
export const DUE_SOON_DAYS = 30;

function toDayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return Math.floor(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000);
}

export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function vaccinationState(nextDueDate: string | null, today: string = todayIso()): VaccineState {
  if (!nextDueDate) return "none";
  const days = toDayNumber(nextDueDate) - toDayNumber(today);
  if (days < 0) return "overdue";
  if (days <= DUE_SOON_DAYS) return "due_soon";
  return "up_to_date";
}

const STATE_RANK: Record<VaccineState, number> = { overdue: 3, due_soon: 2, up_to_date: 1, none: 0 };

/** The most urgent state across a pet's records. */
export function worstVaccinationState(
  nextDueDates: (string | null)[],
  today: string = todayIso(),
): VaccineState {
  let worst: VaccineState = "none";
  for (const date of nextDueDates) {
    const state = vaccinationState(date, today);
    if (STATE_RANK[state] > STATE_RANK[worst]) worst = state;
  }
  return worst;
}

export interface OpeningHours {
  open_days: number[];
  open_time: string;
  close_time: string;
}

/** True when the business is open on the given date (YYYY-MM-DD) and time (HH:MM). Empty values are ignored. */
export function isOpenAt(hours: OpeningHours, date: string, time: string): boolean {
  if (date) {
    const [y, m, d] = date.split("-").map(Number);
    const weekday = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getDay();
    if (!hours.open_days.includes(weekday)) return false;
  }
  if (time) {
    const t = time.slice(0, 5);
    if (t < hours.open_time.slice(0, 5) || t >= hours.close_time.slice(0, 5)) return false;
  }
  return true;
}

export const REQUEST_STATUSES = ["requested", "confirmed", "completed", "cancelled", "no_show"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const STATUS_LABELS: Record<RequestStatus, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};

/** Owners may cancel only while a request is still open. */
export function canOwnerCancel(status: RequestStatus): boolean {
  return status === "requested" || status === "confirmed";
}

export const REQUEST_TYPE_LABELS = {
  adoption: "Adoption request",
  enquiry: "Enquiry",
  appointment: "Appointment",
} as const;

export const CATEGORY_LABELS = {
  pet_shop: "Pet shop",
  groomer: "Groomer",
  clinic: "Clinic",
  shelter: "Shelter",
} as const;
export type BusinessCategory = keyof typeof CATEGORY_LABELS;
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as BusinessCategory[];

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const SPECIES = ["Dog", "Cat", "Rabbit", "Bird", "Fish", "Hamster", "Other"] as const;

export function formatDate(isoDate: string | null): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(time: string | null): string {
  return time ? time.slice(0, 5) : "";
}

export function formatOpenDays(days: number[]): string {
  const sorted = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d));
  if (sorted.length === 7) return "Every day";
  return sorted.map((d) => DAY_NAMES[d] ?? "").join(", ");
}

/** Postgres unique-violation: the same open request already exists. */
export function isDuplicateError(error: { code?: string } | null | undefined): boolean {
  return error?.code === "23505";
}
