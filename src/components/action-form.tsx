"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";
import type { ActionState } from "@/lib/action-state";
import { Alert, buttonStyles } from "./ui";

type ServerAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Please wait…",
  variant = "primary",
  className = "space-y-4",
  submitClassName = "",
  footer,
}: {
  action: ServerAction;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  variant?: keyof typeof buttonStyles;
  className?: string;
  submitClassName?: string;
  footer?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={className} noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.success}</Alert> : null}
      {children}
      <button type="submit" className={`${buttonStyles[variant]} w-full ${submitClassName}`} disabled={pending}>
        {pending ? pendingLabel : submitLabel}
      </button>
      {footer}
    </form>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  className = "",
  pendingLabel = "Saving…",
}: {
  children: ReactNode;
  variant?: keyof typeof buttonStyles;
  className?: string;
  pendingLabel?: string;
}) {
  return (
    <button type="submit" className={`${buttonStyles[variant]} ${className}`}>
      {children}
    </button>
  );
}
