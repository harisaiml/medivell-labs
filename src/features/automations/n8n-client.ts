import "server-only";
import { parseN8nExecutions, parseN8nWorkflows } from "./domain";

const WORKFLOW_LIMIT = 100;
const EXECUTION_LIMIT = 50;
const RESPONSE_LIMIT = 2_000_000;
const REQUEST_TIMEOUT_MS = 8_000;

export class N8nConnectionError extends Error {
  constructor() {
    super("Could not load n8n workflow activity.");
    this.name = "N8nConnectionError";
  }
}

export async function loadN8nActivity(config: { apiBaseUrl: string; apiKey: string }, fetchImpl: typeof fetch = fetch) {
  const url = config.apiBaseUrl.replace(/\/+$/, "");
  const request = async (path: string) => {
    let response: Response;
    try {
      response = await fetchImpl(`${url}/${path}`, {
        headers: { Accept: "application/json", "X-N8N-API-KEY": config.apiKey },
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new N8nConnectionError();
    }
    if (!response.ok || response.redirected || response.status >= 300) throw new N8nConnectionError();
    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (declaredLength > RESPONSE_LIMIT) throw new N8nConnectionError();
    try {
      const body = await response.text();
      if (body.length > RESPONSE_LIMIT) throw new N8nConnectionError();
      return JSON.parse(body) as unknown;
    } catch {
      throw new N8nConnectionError();
    }
  };
  const [workflowPayload, executionPayload] = await Promise.all([
    request(`workflows?limit=${WORKFLOW_LIMIT}`),
    request(`executions?limit=${EXECUTION_LIMIT}&includeData=false`),
  ]);
  const workflows = parseN8nWorkflows(workflowPayload);
  const executions = parseN8nExecutions(executionPayload);
  return {
    workflows,
    executions,
    truncated: Boolean(workflowPayload && typeof workflowPayload === "object" && "nextCursor" in workflowPayload && workflowPayload.nextCursor),
  };
}
