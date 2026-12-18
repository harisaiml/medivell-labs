# Project delivery

Apply `supabase/migrations/20261214000000_project_delivery.sql` after the CRM and client onboarding migrations. Apply `supabase/migrations/20261218122755_project_templates.sql` to enable atomic creation from built-in starters.

## Workflow

- Open **Projects** and create a project for an existing client.
- Set the project name, optional scope, start date, and due date. Choose Blank project or preview a built-in Website & landing page, Brand identity, or AI workflow delivery starter.
- Built-in starters create milestones and To do tasks in the same transaction as the project. Blank projects start without milestones or tasks.
- Open the project to track its delivery status, milestones, and tasks.
- Link tasks to milestones, set priority and due dates, and move tasks through To do, In progress, Blocked, and Done.
- Open a client record and choose **View client projects** to see that client's delivery work.

Projects, milestones, and tasks are private to the workspace owner. Client access and task assignment are not part of this phase. The starter catalog is fixed in the application and migration; users cannot submit checklist JSON or edit shared templates.
