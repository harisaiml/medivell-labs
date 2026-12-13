import Link from "next/link";
import { projectStatusLabels, taskPriorityLabels } from "../domain";
import type { loadProjectDetail } from "../queries";
import { CreateMilestoneForm, CreateTaskForm, ProjectStatusForm, TaskStatusForm, ToggleMilestoneForm } from "./forms";

type Props = Awaited<ReturnType<typeof loadProjectDetail>>;

function formatDate(value: string | null, style: "medium" | "long" = "medium") {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { dateStyle: style }) : "Not set";
}

export function ProjectDetail({ project, client, milestones, tasks, error }: Props) {
  if (!project) return <p className="client-error" role="alert">{error ?? "Project details are unavailable."}</p>;
  const completedTasks = tasks.filter((task) => task.status === "done").length;
  const completedMilestones = milestones.filter((item) => item.completed_at).length;
  const taskPercent = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const milestoneNames = new Map(milestones.map((item) => [item.id, item.title]));

  return (
    <section className="project-workspace" aria-labelledby="project-detail-title">
      <Link className="client-back-link" href="/projects">← All projects</Link>
      <header className="client-detail-heading project-detail-heading">
        <div><p className="client-eyebrow">PROJECT DELIVERY · {client?.company_name ?? "CLIENT ACCOUNT"}</p><h1 id="project-detail-title">{project.name}</h1><p>{project.description || "No project description yet."}</p></div>
        <div className="client-detail-status"><span className={`project-status status-${project.status}`}>{projectStatusLabels[project.status]}</span><ProjectStatusForm projectId={project.id} status={project.status} /></div>
      </header>
      {error && <p className="client-error" role="alert">{error}</p>}

      <div className="client-metrics detail-metrics project-detail-metrics">
        <article><span>Task progress</span><strong>{taskPercent}%</strong><small>{completedTasks} of {tasks.length} tasks complete</small><span className="client-progress-large" role="progressbar" aria-label="Task progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={taskPercent}><span style={{ width: `${taskPercent}%` }} /></span></article>
        <article><span>Milestones</span><strong>{completedMilestones} / {milestones.length}</strong><small>Completed</small></article>
        <article><span>Project dates</span><strong className="project-date-metric">{formatDate(project.due_on)}</strong><small>Starts {formatDate(project.starts_on)}</small></article>
      </div>

      <section className="client-panel" aria-labelledby="milestones-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">PROJECT CHECKPOINTS</p><h2 id="milestones-title">Milestones</h2></div><span>{completedMilestones} / {milestones.length} complete</span></div>
        {milestones.length ? <div className="project-milestones">{milestones.map((milestone) => <article className={`project-milestone${milestone.completed_at ? " completed" : ""}`} key={milestone.id}>
          <ToggleMilestoneForm projectId={project.id} milestoneId={milestone.id} completed={Boolean(milestone.completed_at)} title={milestone.title} />
          <div className="project-milestone-copy"><strong>{milestone.title}</strong>{milestone.description && <p>{milestone.description}</p>}</div>
          <time>{formatDate(milestone.due_on)}</time>
        </article>)}</div> : <p className="client-empty">Add milestones to mark important delivery points.</p>}
        <div className="project-form-wrap"><h3>Add a milestone</h3><CreateMilestoneForm projectId={project.id} /></div>
      </section>

      <section className="client-panel" aria-labelledby="tasks-title">
        <div className="client-panel-heading"><div><p className="client-eyebrow">WORK QUEUE</p><h2 id="tasks-title">Tasks</h2></div><span>{tasks.length} total</span></div>
        {tasks.length ? <div className="crm-table-scroll"><table className="crm-table project-task-table"><thead><tr><th>Task</th><th>Milestone</th><th>Priority</th><th>Due date</th><th>Status</th></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}>
          <td><strong>{task.title}</strong>{task.description && <span className="project-description-cell">{task.description}</span>}</td>
          <td>{task.milestone_id ? milestoneNames.get(task.milestone_id) ?? "Milestone unavailable" : "—"}</td>
          <td><span className={`task-priority priority-${task.priority}`}>{taskPriorityLabels[task.priority]}</span></td>
          <td>{formatDate(task.due_on)}</td>
          <td><TaskStatusForm projectId={project.id} taskId={task.id} status={task.status} /></td>
        </tr>)}</tbody></table></div> : <p className="client-empty">No tasks yet. Add the next action for this project.</p>}
        <div className="project-form-wrap"><h3>Add a task</h3><CreateTaskForm projectId={project.id} milestones={milestones.map(({ id, title }) => ({ id, title }))} /></div>
      </section>
    </section>
  );
}
