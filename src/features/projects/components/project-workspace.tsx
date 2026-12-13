import Link from "next/link";
import { projectStatuses, projectStatusLabels } from "../domain";
import type { loadProjectsWorkspace } from "../queries";
import { CreateProjectForm } from "./forms";

type Props = Awaited<ReturnType<typeof loadProjectsWorkspace>>;

function formatDate(value: string | null) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" }) : "Not set";
}

export function ProjectWorkspace({ projects, clients, taskCounts, count, page, pageSize, query, status, clientId, error }: Props) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const clientNames = new Map(clients.map((client) => [client.id, client.company_name]));
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  if (clientId) params.set("clientId", clientId);
  const pageUrl = (nextPage: number) => {
    const search = new URLSearchParams(params);
    search.set("page", String(nextPage));
    return `/projects?${search.toString()}`;
  };
  const activeCount = projects.filter((project) => project.status === "active").length;
  const openTasks = projects.reduce((total, project) => {
    const progress = taskCounts[project.id];
    return total + (progress ? progress.total - progress.complete : 0);
  }, 0);

  return (
    <section className="project-workspace" aria-labelledby="projects-title">
      <header className="client-page-heading">
        <div><p className="client-eyebrow">MEDIVELL LABS · AGENCYOS</p><h1 id="projects-title">Project delivery</h1><p>Plan client work, track milestones, and keep the next task clear.</p></div>
        <a href="#create-project" className="crm-button primary">New project <span aria-hidden="true">＋</span></a>
      </header>

      <div className="client-metrics project-metrics" aria-label="Project overview">
        <article><span>Projects</span><strong>{count.toLocaleString()}</strong><small>Matching records</small></article>
        <article><span>Active on this page</span><strong>{activeCount.toLocaleString()}</strong><small>In delivery</small></article>
        <article><span>Open tasks on this page</span><strong>{openTasks.toLocaleString()}</strong><small>Across listed projects</small></article>
      </div>

      {error && <p className="client-error" role="alert">{error}</p>}

      <div className="project-layout">
        <section className="client-panel project-list-panel" aria-labelledby="project-list-title">
          <div className="client-panel-heading"><div><p className="client-eyebrow">DELIVERY</p><h2 id="project-list-title">Your projects</h2></div><span>{count.toLocaleString()} records</span></div>
          <form className="client-filters project-filters" method="get" action="/projects">
            <label><span className="client-sr-only">Search projects by name</span><input name="q" type="search" placeholder="Search project name…" defaultValue={query} maxLength={80} /></label>
            <label><span className="client-sr-only">Filter projects by status</span><select name="status" defaultValue={status ?? ""}><option value="">All statuses</option>{projectStatuses.map((value) => <option key={value} value={value}>{projectStatusLabels[value]}</option>)}</select></label>
            <label><span className="client-sr-only">Filter by client</span><select name="clientId" defaultValue={clientId ?? ""}><option value="">All clients</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.company_name}</option>)}</select></label>
            <button className="crm-button secondary" type="submit">Apply</button>
            {(query || status || clientId) && <Link className="crm-clear-link" href="/projects">Clear</Link>}
          </form>
          {projects.length === 0 ? <div className="client-empty">{count === 0 ? "No projects yet. Create one for an existing client to start planning delivery." : "No projects match these filters."}</div> : (
            <div className="crm-table-scroll"><table className="crm-table project-table"><thead><tr><th>Project</th><th>Client</th><th>Status</th><th>Task progress</th><th>Due date</th></tr></thead>
              <tbody>{projects.map((project) => {
                const progress = taskCounts[project.id] ?? { complete: 0, total: 0 };
                const percent = progress.total ? Math.round((progress.complete / progress.total) * 100) : 0;
                return <tr key={project.id}>
                  <td><Link className="client-company-link" href={`/projects/${project.id}`}>{project.name}</Link><span className="project-description-cell">{project.description || "No project description"}</span></td>
                  <td>{clientNames.get(project.client_id) ?? "Client unavailable"}</td>
                  <td><span className={`project-status status-${project.status}`}>{projectStatusLabels[project.status]}</span></td>
                  <td><span className="client-progress-text">{progress.complete} / {progress.total} tasks · {percent}%</span><span className="client-progress-track"><span style={{ width: `${percent}%` }} /></span></td>
                  <td>{formatDate(project.due_on)}</td>
                </tr>;
              })}</tbody></table></div>
          )}
          <footer className="crm-pagination"><span>Page {page} of {totalPages}</span><div><Link href={pageUrl(Math.max(1, page - 1))} aria-disabled={page <= 1} className={page <= 1 ? "disabled" : ""}>Previous</Link><Link href={pageUrl(Math.min(totalPages, page + 1))} aria-disabled={page >= totalPages} className={page >= totalPages ? "disabled" : ""}>Next</Link></div></footer>
        </section>

        <section className="client-panel project-create-panel" id="create-project" aria-labelledby="create-project-title">
          <div className="client-panel-heading"><div><p className="client-eyebrow">START DELIVERY</p><h2 id="create-project-title">Create a project</h2></div></div>
          <CreateProjectForm clients={clients} />
        </section>
      </div>
    </section>
  );
}
