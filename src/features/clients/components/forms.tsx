"use client";

import { useActionState } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import {
  convertWonDealAction, toggleOnboardingItemAction, updateClientStatusAction,
} from "../actions";
import { clientStatuses, clientStatusLabels } from "../domain";

function ActionMessage({ state }: { state: { error: string | null; success: string | null } }) {
  if (state.error) return <p className="client-form-message error" role="alert">{state.error}</p>;
  if (state.success) return <p className="client-form-message success" aria-live="polite">{state.success}</p>;
  return null;
}

export function ConvertDealForm({ dealId }: { dealId: string }) {
  const [state, action, pending] = useActionState(convertWonDealAction, initialFormActionState);
  return (
    <form action={action} className="client-convert-form">
      <input type="hidden" name="dealId" value={dealId} />
      <button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Adding…" : "Convert to client ↗"}</button>
      <ActionMessage state={state} />
    </form>
  );
}

export function ClientStatusForm({ clientId, status }: { clientId: string; status: (typeof clientStatuses)[number] }) {
  const [state, action, pending] = useActionState(updateClientStatusAction, initialFormActionState);
  return (
    <form action={action} className="client-status-form">
      <input type="hidden" name="clientId" value={clientId} />
      <label className="sr-only" htmlFor={`client-status-${clientId}`}>Client status</label>
      <select id={`client-status-${clientId}`} name="status" defaultValue={status} disabled={pending} onChange={(event) => event.currentTarget.form?.requestSubmit()}>
        {clientStatuses.map((value) => <option key={value} value={value}>{clientStatusLabels[value]}</option>)}
      </select>
      <ActionMessage state={state} />
    </form>
  );
}

export function OnboardingItemForm({ clientId, itemId, completed, title }: { clientId: string; itemId: string; completed: boolean; title: string }) {
  const [state, action, pending] = useActionState(toggleOnboardingItemAction, initialFormActionState);
  return (
    <form action={action} className={`client-checklist-item${completed ? " completed" : ""}`}>
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="completed" value={String(!completed)} />
      <button className="client-check-toggle" type="submit" disabled={pending} aria-label={`${completed ? "Reopen" : "Complete"}: ${title}`} aria-pressed={completed}>
        <span aria-hidden="true">{completed ? "✓" : ""}</span>
      </button>
      <span className="client-check-title">{title}</span>
      <ActionMessage state={state} />
    </form>
  );
}
