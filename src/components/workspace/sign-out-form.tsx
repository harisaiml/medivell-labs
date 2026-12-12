import { signOut } from "@/app/actions/auth";

export function SignOutForm({ email }: { email: string }) {
  return (
    <div className="user-chip">
      <span className="user-avatar" aria-hidden="true">{email.slice(0, 1).toUpperCase()}</span>
      <span className="user-email">{email}</span>
      <form action={signOut}>
        <button className="button button-quiet" type="submit">Sign out</button>
      </form>
    </div>
  );
}
