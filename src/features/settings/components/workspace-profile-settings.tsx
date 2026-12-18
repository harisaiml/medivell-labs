"use client";

import { useActionState } from "react";
import type { Database } from "@/lib/supabase/database.types";
import { initialFormActionState } from "@/lib/form-action-state";
import { saveWorkspaceProfileAction } from "../actions";
import { profileCurrencies } from "../domain";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export function WorkspaceProfileSettings({ profile, email }: { profile: Pick<Profile, "full_name" | "currency_code" | "timezone">; email: string | null }) {
  const [state, action, pending] = useActionState(saveWorkspaceProfileAction, initialFormActionState);
  return <section className="workspace-profile-settings" aria-labelledby="workspace-profile-title">
    <header className="workspace-profile-heading"><div><p className="ai-settings-kicker">PRIVATE WORKSPACE</p><h2 id="workspace-profile-title">Workspace profile</h2><p>Set the owner name and defaults used across Medivell Labs.</p></div></header>
    <article className="ai-settings-card">
      {email && <p className="workspace-profile-email"><span>Signed in as</span><strong>{email}</strong></p>}
      <form action={action} className="ai-settings-form">
        <div className="ai-settings-grid">
          <label className="ai-settings-field" htmlFor="workspace-full-name"><span>Owner display name <small>(optional)</small></span><input id="workspace-full-name" name="fullName" type="text" maxLength={120} autoComplete="name" defaultValue={profile.full_name ?? ""} /></label>
          <label className="ai-settings-field" htmlFor="workspace-currency"><span>Default finance currency</span><select id="workspace-currency" name="currencyCode" defaultValue={profile.currency_code}>{profileCurrencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}</select></label>
          <label className="ai-settings-field" htmlFor="workspace-timezone"><span>Workspace timezone</span><input id="workspace-timezone" name="timezone" type="text" maxLength={100} autoCapitalize="none" autoComplete="off" spellCheck={false} aria-describedby="workspace-timezone-help" defaultValue={profile.timezone} /></label>
        </div>
        <p className="ai-settings-help" id="workspace-timezone-help">Use an IANA timezone such as <code>Asia/Karachi</code> or <code>UTC</code>. This affects reporting dates and dashboard boundaries.</p>
        <p className="ai-settings-help">Changing the default currency affects new finance records. Existing invoice and expense currencies stay as recorded.</p>
        <div className="ai-settings-actions"><button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save workspace profile"}</button>{state.error ? <p className="ai-settings-message error" role="alert">{state.error}</p> : state.success ? <p className="ai-settings-message success" aria-live="polite">{state.success}</p> : null}</div>
      </form>
    </article>
  </section>;
}
