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
    };
    Views: Record<string, never>;
    Functions: {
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
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
