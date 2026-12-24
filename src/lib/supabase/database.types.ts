export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
type Table<Row, Insert, Update = Partial<Insert>> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };
type LeadStatus = "new" | "working" | "qualified" | "converted" | "disqualified";
type DealStage = "new_lead" | "qualified" | "contacted" | "interested" | "meeting_booked" | "proposal_sent" | "negotiation" | "won" | "lost";
type CurrencyCode = "PKR" | "USD" | "GBP" | "AUD" | "CAD";
type ClientStatus = "onboarding" | "active" | "paused" | "completed";
type ProjectStatus = "planning" | "active" | "on_hold" | "completed" | "cancelled";
type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
type TaskPriority = "low" | "normal" | "high" | "urgent";
type InvoiceStatus = "draft" | "sent" | "void";
type PaymentMethod = "bank_transfer" | "cash" | "card" | "other";
type ExpenseCategory = "software" | "contractor" | "marketing" | "operations" | "travel" | "other";
type AiAgentKey = "research" | "planning" | "lead_discovery" | "assistant";
type AiProvider = "openai" | "gemini";
type AiApprovalStatus = "pending" | "approved" | "denied" | "expired" | "executed";
type WebsitePageType = "website" | "landing_page";
type WebsitePageStatus = "draft" | "published" | "archived";
type LeadMagnetFormat = "pdf" | "doc" | "docx" | "odt" | "rtf" | "txt" | "md" | "csv" | "xls" | "xlsx" | "ods" | "ppt" | "pptx" | "odp" | "json" | "xml" | "yaml" | "yml" | "html" | "htm" | "jpg" | "jpeg" | "png" | "gif" | "webp" | "avif" | "bmp";
type LeadFields = {
  company_name: string; website: string | null; linkedin_url: string | null; instagram_url: string | null;
  other_social_url: string | null; country: string | null; location: string | null; industry: string | null;
  lead_source: string | null; services_required: string[]; status: LeadStatus; notes: string | null;
};
type CrmLeadArgs = {
  p_company_name: string; p_contact_name: string; p_contact_email: string | null; p_contact_phone: string | null;
  p_website: string | null; p_linkedin_url: string | null; p_instagram_url: string | null; p_other_social_url: string | null;
  p_country: string | null; p_location: string | null; p_industry: string | null; p_lead_source: string | null;
  p_services_required: string[]; p_status: LeadStatus; p_notes: string | null;
};

export interface Database {
  public: {
    Tables: {
      sales_ops_entries: Table<
        { id: string; owner_id: string; title: string; type: string; notes: string | null; url: string | null; storage_path: string | null; original_filename: string | null; created_at: string },
        { id: string; owner_id: string; title: string; type: string; notes: string | null; url: string | null; storage_path: string | null; original_filename: string | null }
      >;
      sales_ops_labels: Table<
        { id: string; owner_id: string; name: string },
        { id?: string; owner_id: string; name: string }
      >;
      sales_ops_entry_labels: Table<
        { entry_id: string; label_id: string; owner_id: string },
        { entry_id: string; label_id: string; owner_id: string }
      >;
      website_pages: Table<
        { id: string; owner_id: string; name: string; url: string; page_type: WebsitePageType; status: WebsitePageStatus; campaign: string | null; notes: string | null; last_reviewed_on: string | null; created_at: string; updated_at: string },
        { owner_id: string; name: string; url: string; page_type: WebsitePageType; status?: WebsitePageStatus; campaign?: string | null; notes?: string | null; last_reviewed_on?: string | null; id?: string; created_at?: string; updated_at?: string },
        { name?: string; url?: string; page_type?: WebsitePageType; status?: WebsitePageStatus; campaign?: string | null; notes?: string | null; last_reviewed_on?: string | null; updated_at?: string }
      >;
      profiles: Table<
        { id: string; full_name: string | null; currency_code: CurrencyCode; timezone: string; created_at: string; updated_at: string },
        { id: string; full_name?: string | null; currency_code?: CurrencyCode; timezone?: string; created_at?: string; updated_at?: string },
        { full_name?: string | null; currency_code?: CurrencyCode; timezone?: string; updated_at?: string }
      >;
      leads: Table<
        LeadFields & { id: string; owner_id: string; search_document: string; deleted_at: string | null; created_at: string; updated_at: string },
        LeadFields & { owner_id: string; id?: string; deleted_at?: string | null; created_at?: string; updated_at?: string },
        Partial<LeadFields> & { updated_at?: string }
      >;
      contacts: Table<
        { id: string; owner_id: string; lead_id: string; name: string; email: string | null; phone: string | null; is_primary: boolean; created_at: string; updated_at: string },
        { owner_id: string; lead_id: string; name: string; email?: string | null; phone?: string | null; is_primary?: boolean; id?: string; created_at?: string; updated_at?: string },
        { name?: string; email?: string | null; phone?: string | null; is_primary?: boolean; updated_at?: string }
      >;
      deals: Table<
        { id: string; owner_id: string; lead_id: string; title: string; stage: DealStage; amount: number; currency_code: CurrencyCode; expected_close_date: string | null; created_at: string; updated_at: string },
        { owner_id: string; lead_id: string; title: string; stage?: DealStage; amount?: number; currency_code?: CurrencyCode; expected_close_date?: string | null; id?: string; created_at?: string; updated_at?: string },
        { title?: string; stage?: DealStage; amount?: number; currency_code?: CurrencyCode; expected_close_date?: string | null; updated_at?: string }
      >;
      activities: Table<
        { id: string; owner_id: string; lead_id: string; kind: "call" | "email" | "meeting" | "note"; summary: string; occurred_at: string; created_at: string },
        { owner_id: string; lead_id: string; kind: "call" | "email" | "meeting" | "note"; summary: string; occurred_at?: string; id?: string; created_at?: string },
        never
      >;
      follow_ups: Table<
        { id: string; owner_id: string; lead_id: string; due_at: string; note: string; completed_at: string | null; created_at: string; updated_at: string },
        { owner_id: string; lead_id: string; due_at: string; note: string; completed_at?: string | null; id?: string; created_at?: string; updated_at?: string },
        { due_at?: string; note?: string; completed_at?: string | null; updated_at?: string }
      >;
      clients: Table<
        { id: string; owner_id: string; lead_id: string; deal_id: string; company_name: string; primary_contact_name: string; primary_contact_email: string | null; primary_contact_phone: string | null; website: string | null; started_on: string; status: ClientStatus; notes: string | null; created_at: string; updated_at: string },
        { owner_id: string; lead_id: string; deal_id: string; company_name: string; primary_contact_name: string; primary_contact_email?: string | null; primary_contact_phone?: string | null; website?: string | null; started_on?: string; status?: ClientStatus; notes?: string | null; id?: string; created_at?: string; updated_at?: string },
        { status?: ClientStatus; notes?: string | null; updated_at?: string }
      >;
      client_onboarding_items: Table<
        { id: string; owner_id: string; client_id: string; item_key: string; title: string; position: number; completed_at: string | null; created_at: string },
        { owner_id: string; client_id: string; item_key: string; title: string; position: number; id?: string; completed_at?: string | null; created_at?: string },
        { completed_at?: string | null }
      >;
      projects: Table<
        { id: string; owner_id: string; client_id: string; name: string; description: string | null; status: ProjectStatus; starts_on: string | null; due_on: string | null; created_at: string; updated_at: string },
        { owner_id: string; client_id: string; name: string; description?: string | null; status?: ProjectStatus; starts_on?: string | null; due_on?: string | null; id?: string; created_at?: string; updated_at?: string },
        { name?: string; description?: string | null; status?: ProjectStatus; starts_on?: string | null; due_on?: string | null; updated_at?: string }
      >;
      project_milestones: Table<
        { id: string; owner_id: string; project_id: string; title: string; description: string | null; due_on: string | null; completed_at: string | null; created_at: string; updated_at: string },
        { owner_id: string; project_id: string; title: string; description?: string | null; due_on?: string | null; completed_at?: string | null; id?: string; created_at?: string; updated_at?: string },
        { title?: string; description?: string | null; due_on?: string | null; completed_at?: string | null; updated_at?: string }
      >;
      tasks: Table<
        { id: string; owner_id: string; project_id: string; milestone_id: string | null; title: string; description: string | null; status: TaskStatus; priority: TaskPriority; due_on: string | null; completed_at: string | null; created_at: string; updated_at: string },
        { owner_id: string; project_id: string; milestone_id?: string | null; title: string; description?: string | null; status?: TaskStatus; priority?: TaskPriority; due_on?: string | null; completed_at?: string | null; id?: string; created_at?: string; updated_at?: string },
        { milestone_id?: string | null; title?: string; description?: string | null; status?: TaskStatus; priority?: TaskPriority; due_on?: string | null; completed_at?: string | null; updated_at?: string }
      >;
      invoices: Table<
        { id: string; owner_id: string; client_id: string; invoice_number: string; status: InvoiceStatus; issued_on: string; due_on: string | null; currency_code: CurrencyCode; notes: string | null; created_at: string; updated_at: string },
        { owner_id: string; client_id: string; currency_code: CurrencyCode; issued_on?: string; due_on?: string | null; status?: InvoiceStatus; invoice_number?: string; notes?: string | null; id?: string; created_at?: string; updated_at?: string },
        { status?: InvoiceStatus; due_on?: string | null; notes?: string | null; updated_at?: string }
      >;
      invoice_items: Table<
        { id: string; owner_id: string; invoice_id: string; description: string; quantity: number; unit_amount: number; line_total: number; created_at: string },
        { owner_id: string; invoice_id: string; description: string; quantity: number; unit_amount: number; id?: string; created_at?: string },
        never
      >;
      payments: Table<
        { id: string; owner_id: string; invoice_id: string; amount: number; paid_on: string; method: PaymentMethod; reference: string | null; created_at: string },
        { owner_id: string; invoice_id: string; amount: number; paid_on?: string; method: PaymentMethod; reference?: string | null; id?: string; created_at?: string },
        never
      >;
      expenses: Table<
        { id: string; owner_id: string; description: string; category: ExpenseCategory; amount: number; currency_code: CurrencyCode; spent_on: string; notes: string | null; created_at: string; updated_at: string },
        { owner_id: string; description: string; category: ExpenseCategory; amount: number; currency_code: CurrencyCode; spent_on?: string; notes?: string | null; id?: string; created_at?: string; updated_at?: string },
        { description?: string; category?: ExpenseCategory; amount?: number; currency_code?: CurrencyCode; spent_on?: string; notes?: string | null; updated_at?: string }
      >;
      ai_agent_configs: Table<
        { id: string; owner_id: string; agent_key: AiAgentKey; provider: AiProvider; model_id: string; enabled: boolean; max_input_tokens: number; max_output_tokens: number; timeout_ms: number; max_run_cost_usd: number; daily_budget_usd: number | null; monthly_budget_usd: number | null; capability_verified_at: string | null; capability_source: string | null; pricing_input_micros_per_million: number | null; pricing_cached_input_micros_per_million: number | null; pricing_output_micros_per_million: number | null; pricing_web_search_micros_per_call: number | null; pricing_effective_on: string | null; pricing_source_url: string | null; created_at: string; updated_at: string },
        { owner_id: string; agent_key: AiAgentKey; provider: AiProvider; model_id: string; enabled?: boolean; max_input_tokens?: number; max_output_tokens?: number; timeout_ms?: number; max_run_cost_usd?: number; daily_budget_usd?: number | null; monthly_budget_usd?: number | null; capability_verified_at?: string | null; capability_source?: string | null; pricing_input_micros_per_million?: number | null; pricing_cached_input_micros_per_million?: number | null; pricing_output_micros_per_million?: number | null; pricing_web_search_micros_per_call?: number | null; pricing_effective_on?: string | null; pricing_source_url?: string | null; id?: string; created_at?: string; updated_at?: string },
        { provider?: AiProvider; model_id?: string; enabled?: boolean; max_input_tokens?: number; max_output_tokens?: number; timeout_ms?: number; max_run_cost_usd?: number; daily_budget_usd?: number | null; monthly_budget_usd?: number | null; capability_verified_at?: string | null; capability_source?: string | null; pricing_input_micros_per_million?: number | null; pricing_cached_input_micros_per_million?: number | null; pricing_output_micros_per_million?: number | null; pricing_web_search_micros_per_call?: number | null; pricing_effective_on?: string | null; pricing_source_url?: string | null; updated_at?: string }
      >;
      ai_owner_budgets: Table<
        { owner_id: string; daily_budget_usd: number | null; monthly_budget_usd: number | null; created_at: string; updated_at: string },
        { owner_id: string; daily_budget_usd?: number | null; monthly_budget_usd?: number | null; created_at?: string; updated_at?: string },
        { daily_budget_usd?: number | null; monthly_budget_usd?: number | null; updated_at?: string }
      >;
      ai_agent_runs: Table<
        { id: string; owner_id: string; agent_key: AiAgentKey; status: "queued" | "running" | "succeeded" | "failed" | "cancelled"; provider: AiProvider | null; model_id: string | null; idempotency_key: string | null; summary: string | null; error_code: string | null; input_digest: string | null; created_at: string; started_at: string | null; completed_at: string | null },
        { owner_id: string; agent_key: AiAgentKey; status?: "queued" | "running" | "succeeded" | "failed" | "cancelled"; provider?: AiProvider | null; model_id?: string | null; idempotency_key?: string | null; summary?: string | null; error_code?: string | null; input_digest?: string | null; id?: string; created_at?: string; started_at?: string | null; completed_at?: string | null },
        never
      >;
      ai_usage_events: Table<
        { id: string; owner_id: string; run_id: string; provider: AiProvider; model_id: string; attempt: number; provider_request_id: string | null; input_tokens: number | null; output_tokens: number | null; cached_input_tokens: number | null; reasoning_tokens: number | null; estimated_cost_usd: number; pricing_snapshot: Json; cost_is_estimate: boolean; recorded_at: string },
        never,
        never
      >;
      ai_budget_reservations: Table<
        { id: string; owner_id: string; run_id: string; reserved_usd: number; settled_cost_usd: number | null; status: "reserved" | "settled" | "released" | "expired"; created_at: string; expires_at: string; settled_at: string | null },
        never,
        never
      >;
      ai_run_events: Table<
        { id: string; owner_id: string; run_id: string; event_type: "approval_requested" | "approval_decided" | "artifact_created" | "artifact_deleted" | "handoff_issued" | "handoff_receipt"; metadata: Json; created_at: string },
        never,
        never
      >;
      ai_approval_requests: Table<
        { id: string; owner_id: string; run_id: string; action_key: string; arguments_sha256: string; target_ids: Json; preview: string; proposal_payload: string | null; status: AiApprovalStatus; expires_at: string; decided_at: string | null; created_at: string },
        { owner_id: string; run_id: string; action_key: string; arguments_sha256: string; target_ids?: Json; preview: string; proposal_payload?: string | null; expires_at?: string; id?: string; created_at?: string },
        never
      >;
      ai_artifacts: Table<
        { id: string; owner_id: string; run_id: string; storage_path: string; file_name: string; media_type: "text/plain" | "text/markdown" | "application/json"; size_bytes: number; sha256: string; created_at: string },
        { owner_id: string; run_id: string; storage_path: string; file_name: string; media_type: "text/plain" | "text/markdown" | "application/json"; size_bytes: number; sha256: string; id?: string; created_at?: string },
        never
      >;
      workflow_notes: Table<
        { id: string; owner_id: string; title: string; body: string; color: "lime" | "violet" | "blue" | "pink" | "amber" | "neutral"; created_at: string; updated_at: string },
        { owner_id: string; title: string; body?: string; color?: "lime" | "violet" | "blue" | "pink" | "amber" | "neutral"; id?: string; created_at?: string; updated_at?: string },
        { title?: string; body?: string; color?: "lime" | "violet" | "blue" | "pink" | "amber" | "neutral"; updated_at?: string }
      >;
      workflow_assets: Table<
        { id: string; owner_id: string; display_name: string; platform: "n8n" | "make" | "zapier" | "other"; description: string | null; original_filename: string; file_format: "json" | "yaml" | "yml" | "md" | "txt"; content_type: string; storage_path: string; size_bytes: number; sha256: string; created_at: string },
        { owner_id: string; display_name: string; platform: "n8n" | "make" | "zapier" | "other"; description?: string | null; original_filename: string; file_format: "json" | "yaml" | "yml" | "md" | "txt"; content_type: string; storage_path: string; size_bytes: number; sha256: string; id?: string; created_at?: string },
        never
      >;
      lead_magnets: Table<
        { id: string; owner_id: string; title: string; description: string | null; original_filename: string; file_format: LeadMagnetFormat; content_type: string; storage_path: string; size_bytes: number; sha256: string; created_at: string },
        { owner_id: string; title: string; description?: string | null; original_filename: string; file_format: LeadMagnetFormat; content_type: string; storage_path: string; size_bytes: number; sha256: string; id?: string; created_at?: string },
        never
      >;
    };
    Views: Record<string, never>;
    Functions: {
      save_sales_ops_entry: {
        Args: { p_id: string; p_title: string; p_type: string; p_notes: string | null; p_url: string | null; p_storage_path: string | null; p_filename: string | null; p_label_ids: string[]; p_update: boolean };
        Returns: undefined;
      };
      create_project_from_template: {
        Args: { p_client_id: string; p_name: string; p_description: string | null; p_starts_on: string | null; p_due_on: string | null; p_template_key: "blank" | "website_landing_page" | "brand_identity" | "ai_workflow_delivery" };
        Returns: string;
      };
      create_crm_lead: {
        Args: CrmLeadArgs;
        Returns: string;
      };
      update_crm_lead: {
        Args: { p_lead_id: string } & CrmLeadArgs;
        Returns: undefined;
      };
      create_invoice_with_item: {
        Args: { p_client_id: string; p_issued_on: string; p_due_on: string | null; p_currency_code: string; p_notes: string | null; p_item_description: string; p_quantity: number; p_unit_amount: number };
        Returns: string;
      };
      mark_invoice_sent: { Args: { p_invoice_id: string }; Returns: boolean };
      record_invoice_payment: {
        Args: { p_invoice_id: string; p_amount: number; p_paid_on: string; p_method: string; p_reference: string | null };
        Returns: string;
      };
      start_ai_run: {
        Args: { p_agent_key: AiAgentKey; p_idempotency_key: string };
        Returns: { run_id: string; provider: AiProvider; model_id: string; max_input_tokens: number; max_output_tokens: number; timeout_ms: number; max_run_cost_usd: number; pricing_input_micros_per_million: number; pricing_cached_input_micros_per_million: number | null; pricing_output_micros_per_million: number; pricing_web_search_micros_per_call: number | null; pricing_effective_on: string; pricing_source_url: string }[];
      };
      reserve_ai_budget: { Args: { p_run_id: string; p_reserved_usd: number }; Returns: string };
      settle_ai_budget: {
        Args: { p_reservation_id: string; p_provider: AiProvider; p_model_id: string; p_attempt: number; p_provider_request_id: string | null; p_input_tokens: number | null; p_output_tokens: number | null; p_cached_input_tokens: number | null; p_reasoning_tokens: number | null; p_cost_usd: number; p_pricing_snapshot: Json; p_cost_is_estimate?: boolean };
        Returns: string;
      };
      release_ai_budget: { Args: { p_reservation_id: string }; Returns: undefined };
      finish_ai_run: { Args: { p_run_id: string; p_status: "succeeded" | "failed" | "cancelled"; p_summary?: string | null; p_error_code?: string | null }; Returns: undefined };
      decide_ai_approval: { Args: { p_approval_id: string; p_approve: boolean }; Returns: AiApprovalStatus };
      apply_approved_task_batch: { Args: { p_approval_id: string }; Returns: number };
      import_approved_lead_discovery_batch: { Args: { p_approval_id: string }; Returns: number };
      issue_ai_handoff_callback: { Args: { p_run_id: string; p_token_hash: string; p_expires_at: string }; Returns: undefined };
      receive_ai_handoff_callback: { Args: { p_token: string; p_receipt: "accepted" | "rejected" | "failed" }; Returns: boolean };
      get_executive_dashboard: { Args: Record<PropertyKey, never>; Returns: Json };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
