"use client";

import { useActionState, useState } from "react";
import { getAvailableModels } from "@/lib/ai/capabilities";
import type { AiAgentKey, AiProviderId } from "@/lib/ai/types";
import type { Database } from "@/lib/supabase/database.types";
import { initialFormActionState } from "@/lib/form-action-state";
import { saveAiConfigAction, saveOwnerBudgetAction } from "../actions";

type AiConfig = Database["public"]["Tables"]["ai_agent_configs"]["Row"];
type OwnerBudget = Database["public"]["Tables"]["ai_owner_budgets"]["Row"];

const agentTitles: Record<AiAgentKey, string> = {
  research: "Research slot",
  planning: "Planning slot",
  lead_discovery: "Lead discovery slot",
  assistant: "Assistant slot",
};

function dollarsFromMicros(value: number | null) {
  return value === null ? "" : (value / 1_000_000).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

function dollars(value: number | null | undefined) {
  return value === null || value === undefined ? "" : value.toFixed(2);
}

function ActionMessage({ state }: { state: { error: string | null; success: string | null } }) {
  if (state.error) return <p className="ai-settings-message error" role="alert">{state.error}</p>;
  if (state.success) return <p className="ai-settings-message success" aria-live="polite">{state.success}</p>;
  return null;
}

function AiConfigCard({ agentKey, config, providerKeys }: { agentKey: AiAgentKey; config: AiConfig | null; providerKeys: { openai: boolean; gemini: boolean } }) {
  const [provider, setProvider] = useState<AiProviderId | "">(config?.provider ?? "");
  const [model, setModel] = useState(config?.model_id ?? "");
  const [state, action, pending] = useActionState(saveAiConfigAction, initialFormActionState);
  const models = provider ? getAvailableModels(provider) : [];
  const keyStatus = provider ? providerKeys[provider] : null;

  return <article className="ai-settings-card">
    <header className="ai-settings-card-heading">
      <div><p className="ai-settings-kicker">CONFIGURATION SLOT</p><h3>{agentTitles[agentKey]}</h3></div>
      {config?.enabled && <span className="ai-settings-pill">Enabled</span>}
    </header>
    <form action={action} className="ai-settings-form">
      <input type="hidden" name="agentKey" value={agentKey} />
      <div className="ai-settings-grid">
        <label className="ai-settings-field" htmlFor={`${agentKey}-provider`}>
          <span>Provider</span>
          <select id={`${agentKey}-provider`} name="provider" value={provider} onChange={(event) => { setProvider(event.target.value as AiProviderId | ""); setModel(""); }} required>
            <option value="" disabled>Choose a provider</option>
            <option value="openai">OpenAI</option>
            <option value="gemini">Gemini</option>
          </select>
        </label>
        <label className="ai-settings-field" htmlFor={`${agentKey}-model`}>
          <span>Model</span>
          <select id={`${agentKey}-model`} name="modelId" value={model} onChange={(event) => setModel(event.target.value)} required disabled={!provider}>
            <option value="" disabled>Choose a verified model</option>
            {models.map((option) => <option key={option.id} value={option.id}>{option.id}</option>)}
          </select>
        </label>
      </div>
      {provider && <p className="ai-settings-help">{provider === "openai" ? "OpenAI" : "Gemini"} key: <strong>{keyStatus ? "Configured on server" : "Missing from server environment"}</strong>. Key values are never shown or stored here.</p>}

      <fieldset className="ai-settings-fieldset">
        <legend>Provider pricing (USD per million tokens)</legend>
        <div className="ai-settings-grid ai-settings-grid-three">
          <label className="ai-settings-field" htmlFor={`${agentKey}-input-price`}><span>Input</span><input id={`${agentKey}-input-price`} name="pricingInput" type="number" min="0" max="1000" step="0.000001" defaultValue={dollarsFromMicros(config?.pricing_input_micros_per_million ?? null)} /></label>
          <label className="ai-settings-field" htmlFor={`${agentKey}-cached-price`}><span>Cached input <small>(optional)</small></span><input id={`${agentKey}-cached-price`} name="pricingCachedInput" type="number" min="0" max="1000" step="0.000001" defaultValue={dollarsFromMicros(config?.pricing_cached_input_micros_per_million ?? null)} /></label>
          <label className="ai-settings-field" htmlFor={`${agentKey}-output-price`}><span>Output</span><input id={`${agentKey}-output-price`} name="pricingOutput" type="number" min="0" max="1000" step="0.000001" defaultValue={dollarsFromMicros(config?.pricing_output_micros_per_million ?? null)} /></label>
        </div>
        <div className="ai-settings-grid">
          <label className="ai-settings-field" htmlFor={`${agentKey}-effective-on`}><span>Effective date</span><input id={`${agentKey}-effective-on`} name="pricingEffectiveOn" type="date" defaultValue={config?.pricing_effective_on ?? ""} /></label>
          <label className="ai-settings-field" htmlFor={`${agentKey}-price-source`}><span>Pricing source URL</span><input id={`${agentKey}-price-source`} name="pricingSourceUrl" type="url" maxLength={1000} placeholder="https://…" defaultValue={config?.pricing_source_url ?? ""} /></label>
        </div>
        <p className="ai-settings-help">Costs are estimates. Check the provider’s current pricing and record its source and effective date. No model or price is preselected.</p>
      </fieldset>

      {(agentKey === "research" || agentKey === "lead_discovery") && <fieldset className="ai-settings-fieldset"><legend>OpenAI web search pricing</legend>
        <label className="ai-settings-field" htmlFor={`${agentKey}-web-search-price`}><span>Price per search call (USD)</span><input id={`${agentKey}-web-search-price`} name="pricingWebSearchMicrosPerCall" type="number" min="0" max="1000" step="0.000001" defaultValue={dollarsFromMicros(config?.pricing_web_search_micros_per_call ?? null)} /></label>
        <p className="ai-settings-help">Required to enable {agentKey === "research" ? "Research" : "Lead Discovery"}. Record the provider’s current per-call rate. Each request allows at most 3 searches; total cost is an estimate because search-result token usage can vary.</p>
      </fieldset>}

      <fieldset className="ai-settings-fieldset">
        <legend>Spend and request limits</legend>
        <div className="ai-settings-grid ai-settings-grid-four">
          <label className="ai-settings-field" htmlFor={`${agentKey}-run-cap`}><span>Per-run cap (USD)</span><input id={`${agentKey}-run-cap`} name="maxRunCostUsd" type="number" min="0.01" max="1000000" step="0.01" defaultValue={config ? dollars(config.max_run_cost_usd) : ""} required /></label>
          <label className="ai-settings-field" htmlFor={`${agentKey}-daily-cap`}><span>Daily slot limit (USD)</span><input id={`${agentKey}-daily-cap`} name="dailyBudgetUsd" type="number" min="0.01" max="1000000" step="0.01" defaultValue={dollars(config?.daily_budget_usd)} /></label>
          <label className="ai-settings-field" htmlFor={`${agentKey}-monthly-cap`}><span>Monthly slot limit (USD)</span><input id={`${agentKey}-monthly-cap`} name="monthlyBudgetUsd" type="number" min="0.01" max="1000000" step="0.01" defaultValue={dollars(config?.monthly_budget_usd)} /></label>
          <label className="ai-settings-field" htmlFor={`${agentKey}-timeout`}><span>Timeout (ms)</span><input id={`${agentKey}-timeout`} name="timeoutMs" type="number" min="1000" max="120000" step="1000" defaultValue={config?.timeout_ms ?? 30000} required /></label>
          <label className="ai-settings-field" htmlFor={`${agentKey}-input-tokens`}><span>Input token cap</span><input id={`${agentKey}-input-tokens`} name="maxInputTokens" type="number" min="1" max="1000000" step="1000" defaultValue={config?.max_input_tokens ?? 12000} required /></label>
          <label className="ai-settings-field" htmlFor={`${agentKey}-output-tokens`}><span>Output token cap</span><input id={`${agentKey}-output-tokens`} name="maxOutputTokens" type="number" min="1" max="32768" step="100" defaultValue={config?.max_output_tokens ?? 2000} required /></label>
        </div>
      </fieldset>

      <label className="ai-settings-enable"><input type="checkbox" name="enabled" defaultChecked={config?.enabled ?? false} /><span>Enable this configuration</span></label>
      <div className="ai-settings-actions"><button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save configuration"}</button><ActionMessage state={state} /></div>
    </form>
  </article>;
}

function OwnerBudgetForm({ budget }: { budget: OwnerBudget | null }) {
  const [state, action, pending] = useActionState(saveOwnerBudgetAction, initialFormActionState);
  return <article className="ai-settings-card">
    <header className="ai-settings-card-heading"><div><p className="ai-settings-kicker">GLOBAL GUARDRAIL</p><h3>Owner spend limits</h3></div></header>
    <p className="ai-settings-help">These limits apply across all configuration slots. Leave a field blank to leave that period uncapped.</p>
    <form action={action} className="ai-settings-form">
      <div className="ai-settings-grid">
        <label className="ai-settings-field" htmlFor="owner-daily-budget"><span>Daily limit (USD)</span><input id="owner-daily-budget" name="dailyBudgetUsd" type="number" min="0.01" max="1000000" step="0.01" defaultValue={dollars(budget?.daily_budget_usd)} /></label>
        <label className="ai-settings-field" htmlFor="owner-monthly-budget"><span>Monthly limit (USD)</span><input id="owner-monthly-budget" name="monthlyBudgetUsd" type="number" min="0.01" max="1000000" step="0.01" defaultValue={dollars(budget?.monthly_budget_usd)} /></label>
      </div>
      <div className="ai-settings-actions"><button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save owner limits"}</button><ActionMessage state={state} /></div>
    </form>
  </article>;
}

export function AiSettings({ configs, ownerBudget, providerKeys }: { configs: AiConfig[]; ownerBudget: OwnerBudget | null; providerKeys: { openai: boolean; gemini: boolean } }) {
  const slots: AiAgentKey[] = ["assistant", "research", "planning", "lead_discovery"];
  return <section className="ai-settings" aria-labelledby="ai-gateway-title">
    <div className="crm-page-heading"><div><p className="crm-eyebrow">AI CONFIGURATION</p><h2 id="ai-gateway-title">AI gateway</h2><p className="crm-subheading">Choose provider models, pricing references, and spend limits. Configuration slots do not run until an agent feature is separately approved.</p></div></div>
    <div className="ai-settings-summary" aria-label="Provider key status">
      <p><span>OpenAI key</span><strong>{providerKeys.openai ? "Configured" : "Not configured"}</strong></p>
      <p><span>Gemini key</span><strong>{providerKeys.gemini ? "Configured" : "Not configured"}</strong></p>
    </div>
    <OwnerBudgetForm budget={ownerBudget} />
    <div className="ai-settings-list">{slots.map((agentKey) => <AiConfigCard key={agentKey} agentKey={agentKey} config={configs.find((item) => item.agent_key === agentKey) ?? null} providerKeys={providerKeys} />)}</div>
  </section>;
}
