import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(resolve(process.cwd(), "supabase/migrations/20261216121223_ai_safety_foundation.sql"), "utf8");
const businessTables = ["ai_run_events", "ai_approval_requests", "ai_artifacts", "ai_handoff_callbacks"];

describe("AI safety foundation migration", () => {
  it.each(businessTables)("enables RLS on %s", (table) => {
    expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
  });

  it("binds review, artifacts, and callback rows to the run owner", () => {
    expect(migration.match(/foreign key \(run_id, owner_id\)[\s\S]+?references public\.ai_agent_runs \(id, owner_id\)/gi)).toHaveLength(4);
    expect(migration).toMatch(/arguments_sha256 text not null check \(arguments_sha256 ~ '\^\[a-f0-9\]\{64\}\$'/i);
    expect(migration).toMatch(/file_size_limit, allowed_mime_types\)[\s\S]+?2097152[\s\S]+?text\/markdown/);
  });

  it("limits approval decisions to one owner decision and callback updates to a receipt event", () => {
    expect(migration).toMatch(/where id = p_approval_id and owner_id = v_owner_id and status = 'pending'/);
    expect(migration).toMatch(/consumed_at is null and expires_at > now\(\)/);
    expect(migration).toMatch(/event_type, metadata\)[\s\S]+?'handoff_receipt'[\s\S]+?jsonb_build_object\('receipt', p_receipt\)/);
    expect(migration).not.toMatch(/update public\.ai_agent_runs/);
  });

  it("does not expose callback token rows or public artifact access", () => {
    expect(migration).toMatch(/revoke all on public\.ai_run_events, public\.ai_approval_requests, public\.ai_artifacts, public\.ai_handoff_callbacks from anon, authenticated/i);
    expect(migration).toMatch(/values \('ai-private-artifacts', 'ai-private-artifacts', false/);
    expect(migration).toMatch(/grant execute on function public\.receive_ai_handoff_callback\(text, text\) to anon, authenticated/);
  });
});
