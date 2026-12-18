"use client";

import { useActionState, useState } from "react";
import { initialFormActionState } from "@/lib/form-action-state";
import {
  createMilestoneAction, createProjectAction, createTaskAction,
  toggleMilestoneAction, updateProjectStatusAction, updateTaskStatusAction,
} from "../actions";
import { projectStatuses, projectStatusLabels, projectTemplates, taskPriorities, taskPriorityLabels, taskStatuses, taskStatusLabels } from "../domain";

type ClientOption = { id: string; company_name: string };
type MilestoneOption = { id: string; title: string };

function ActionMessage({ state }: { state: { error: string | null; success: string | null } }) {
  if (state.error) return <p className="project-form-message error" role="alert">{state.error}</p>;
  if (state.success) return <p className="project-form-message success" aria-live="polite">{state.success}</p>;
  return null;
}

export function CreateProjectForm({ clients }: { clients: ClientOption[] }) {
  const [state, action, pending] = useActionState(createProjectAction, initialFormActionState);
  const [templateKey, setTemplateKey] = useState<(typeof projectTemplates)[number]["key"]>("blank");
  const selectedTemplate = projectTemplates.find((template) => template.key === templateKey) ?? projectTemplates[0];
  return (
    <form action={action} className="project-form project-create-form">
      <label>Client<select name="clientId" required defaultValue=""><option value="" disabled>Select a client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.company_name}</option>)}</select></label>
      <label>Project name<input name="name" required minLength={2} maxLength={160} placeholder="Website refresh" /></label>
      <label>Description<textarea name="description" rows={2} maxLength={3000} placeholder="What will be delivered?" /></label>
      <label>Project starter<select name="templateKey" value={templateKey} onChange={(event) => setTemplateKey(event.currentTarget.value as typeof templateKey)}>{projectTemplates.map((template) => <option key={template.key} value={template.key}>{template.name}</option>)}</select></label>
      <div className="project-template-preview" aria-live="polite"><p>{selectedTemplate.description}</p>{selectedTemplate.milestones.length > 0 && <ul>{selectedTemplate.milestones.map((milestone) => <li key={milestone.title}><strong>{milestone.title}</strong><span>{milestone.tasks.join(" · ")}</span></li>)}</ul>}</div>
      <div className="project-form-row"><label>Start date<input type="date" name="startsOn" /></label><label>Due date<input type="date" name="dueOn" /></label></div>
      <button className="crm-button primary" type="submit" disabled={pending || clients.length === 0}>{pending ? "Creating…" : "Create project"}</button>
      {!clients.length && <p className="project-form-note">Add a client before creating a project.</p>}
      <ActionMessage state={state} />
    </form>
  );
}

export function ProjectStatusForm({ projectId, status }: { projectId: string; status: (typeof projectStatuses)[number] }) {
  const [state, action, pending] = useActionState(updateProjectStatusAction, initialFormActionState);
  return (
    <form action={action} className="project-status-form">
      <input type="hidden" name="projectId" value={projectId} />
      <label className="client-sr-only" htmlFor={`project-status-${projectId}`}>Project status</label>
      <select id={`project-status-${projectId}`} name="status" defaultValue={status} disabled={pending} onChange={(event) => event.currentTarget.form?.requestSubmit()}>
        {projectStatuses.map((value) => <option key={value} value={value}>{projectStatusLabels[value]}</option>)}
      </select>
      <ActionMessage state={state} />
    </form>
  );
}

export function CreateMilestoneForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState(createMilestoneAction, initialFormActionState);
  return (
    <form action={action} className="project-form project-inline-form">
      <input type="hidden" name="projectId" value={projectId} />
      <label>Milestone name<input name="title" required minLength={2} maxLength={160} placeholder="Design approved" /></label>
      <label>Description<input name="description" maxLength={2000} placeholder="Optional details" /></label>
      <label>Due date<input type="date" name="dueOn" /></label>
      <button className="crm-button secondary" type="submit" disabled={pending}>{pending ? "Adding…" : "Add milestone"}</button>
      <ActionMessage state={state} />
    </form>
  );
}

export function ToggleMilestoneForm({ projectId, milestoneId, completed, title }: { projectId: string; milestoneId: string; completed: boolean; title: string }) {
  const [state, action, pending] = useActionState(toggleMilestoneAction, initialFormActionState);
  return (
    <form action={action} className="project-milestone-toggle">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="milestoneId" value={milestoneId} />
      <input type="hidden" name="completed" value={String(!completed)} />
      <button className="client-check-toggle" type="submit" disabled={pending} aria-label={`${completed ? "Reopen" : "Complete"} milestone: ${title}`} aria-pressed={completed}><span aria-hidden="true">{completed ? "✓" : ""}</span></button>
      <ActionMessage state={state} />
    </form>
  );
}

export function CreateTaskForm({ projectId, milestones }: { projectId: string; milestones: MilestoneOption[] }) {
  const [state, action, pending] = useActionState(createTaskAction, initialFormActionState);
  return (
    <form action={action} className="project-form project-task-form">
      <input type="hidden" name="projectId" value={projectId} />
      <label>Task name<input name="title" required minLength={2} maxLength={160} placeholder="Prepare first draft" /></label>
      <label>Milestone<select name="milestoneId" defaultValue=""><option value="">No milestone</option>{milestones.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      <label>Priority<select name="priority" defaultValue="normal">{taskPriorities.map((value) => <option key={value} value={value}>{taskPriorityLabels[value]}</option>)}</select></label>
      <label>Due date<input type="date" name="dueOn" /></label>
      <label>Description<input name="description" maxLength={2000} placeholder="Optional details" /></label>
      <button className="crm-button primary" type="submit" disabled={pending}>{pending ? "Adding…" : "Add task"}</button>
      <ActionMessage state={state} />
    </form>
  );
}

export function TaskStatusForm({ projectId, taskId, status }: { projectId: string; taskId: string; status: (typeof taskStatuses)[number] }) {
  const [state, action, pending] = useActionState(updateTaskStatusAction, initialFormActionState);
  return (
    <form action={action} className="project-task-status-form">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="taskId" value={taskId} />
      <label className="client-sr-only" htmlFor={`task-status-${taskId}`}>Status for this task</label>
      <select id={`task-status-${taskId}`} name="status" defaultValue={status} disabled={pending} onChange={(event) => event.currentTarget.form?.requestSubmit()}>
        {taskStatuses.map((value) => <option key={value} value={value}>{taskStatusLabels[value]}</option>)}
      </select>
      <ActionMessage state={state} />
    </form>
  );
}
