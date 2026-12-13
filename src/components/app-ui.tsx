import type { ReactNode } from "react";
import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, PawPrint, type LucideIcon } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import {
  STATUS_LABELS,
  vaccinationState,
  type RequestStatus,
  type VaccineState,
} from "@/lib/domain";
import { friendlyMessage, isNetworkError } from "@/lib/network";
import type { PhotoBucket } from "@/lib/photos";
import { cn } from "@/lib/utils";

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/favicon.svg"
      width={size}
      height={size}
      alt="PetConnect logo"
      className="shrink-0 rounded-2xl"
    />
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 pt-6 pb-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-3xl border bg-card p-4 shadow-sm", className)}>{children}</div>
  );
}

export function EmptyState({
  icon: Icon = PawPrint,
  title,
  text,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed bg-card px-6 py-10 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-7" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-4 px-4 pt-6" role="status" aria-label="Loading">
      <Skeleton className="h-8 w-40 rounded-xl" />
      <Skeleton className="h-4 w-64 rounded-xl" />
      <Skeleton className="h-28 w-full rounded-3xl" />
      <Skeleton className="h-28 w-full rounded-3xl" />
      <Skeleton className="h-28 w-full rounded-3xl" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="px-4 pt-10">
      <EmptyState
        title={isNetworkError(error) ? "No connection" : "This page didn't load"}
        text={friendlyMessage(error)}
        action={
          <Button
            onClick={() => {
              void router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
        }
      />
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="px-4 pt-10">
      <EmptyState
        title="Not found"
        text="This item doesn't exist any more, or you don't have access to it."
        action={
          <Button asChild>
            <Link to="/home">Back to Home</Link>
          </Button>
        }
      />
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Matches the Input look for native <select> elements. */
export const selectClass =
  "h-12 w-full rounded-xl border border-input bg-card px-3 text-base shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

export function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-xs text-muted-foreground">{children}</p>;
}

const pill = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap";

const STATUS_STYLES: Record<RequestStatus, string> = {
  requested: "bg-accent text-accent-foreground",
  confirmed: "bg-primary text-primary-foreground",
  completed: "bg-secondary text-secondary-foreground",
  cancelled: "bg-muted text-muted-foreground",
  no_show: "bg-destructive text-destructive-foreground",
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  return <span className={cn(pill, STATUS_STYLES[status])}>{STATUS_LABELS[status]}</span>;
}

const VACCINE_BADGES: Record<VaccineState, { label: string; className: string } | null> = {
  overdue: { label: "Overdue", className: "bg-destructive text-destructive-foreground" },
  due_soon: { label: "Due soon", className: "bg-accent text-accent-foreground" },
  up_to_date: { label: "Up to date", className: "bg-secondary text-secondary-foreground" },
  none: null,
};

export function VaccineStateBadge({ state }: { state: VaccineState }) {
  const badge = VACCINE_BADGES[state];
  if (!badge) return null;
  return <span className={cn(pill, badge.className)}>{badge.label}</span>;
}

export function VaccineBadge({ nextDueDate }: { nextDueDate: string | null }) {
  return <VaccineStateBadge state={vaccinationState(nextDueDate)} />;
}

export function VerifiedBadge() {
  return (
    <span className={cn(pill, "bg-secondary text-secondary-foreground")}>
      <BadgeCheck className="size-3.5" aria-hidden="true" />
      Verified
    </span>
  );
}

/** Resolves a stored photo: sample photos are plain URLs, uploads are private and need a signed link. */
export function usePhotoUrl(bucket: PhotoBucket, value: string | null): string | null {
  const direct = !!value && (value.startsWith("/") || value.startsWith("http"));
  const signed = useQuery({
    queryKey: ["photo", bucket, value],
    enabled: !!value && !direct,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(value ?? "", 3600);
      if (error) throw new Error(friendlyMessage(error));
      return data.signedUrl;
    },
  });
  if (direct) return value;
  return signed.data ?? null;
}

export function Photo({
  bucket,
  value,
  alt,
  className,
  priority = false,
}: {
  bucket: PhotoBucket;
  value: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const url = usePhotoUrl(bucket, value);
  if (!url) {
    return (
      <div
        className={cn("flex items-center justify-center bg-primary/10 text-primary", className)}
        role="img"
        aria-label={`${alt} (no photo)`}
      >
        <PawPrint className="size-1/3" aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={alt}
      width={800}
      height={800}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      className={cn("bg-muted object-cover", className)}
    />
  );
}

export function ConfirmButton({
  label,
  title,
  text,
  confirmLabel,
  onConfirm,
  disabled = false,
  icon: Icon,
}: {
  label: string;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  icon?: LucideIcon;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled} className="text-destructive">
          {Icon ? <Icon aria-hidden="true" /> : null}
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
