import { mailEnabled } from "../../lib/mail";
import { currentUser } from "../../lib/auth";
import { redirect } from "next/navigation";
import { AuthForm } from "../../components/AuthForm";
export const metadata = { title: "Sign in | Fintech Jobs", robots: { index: false } };
export default async function Page() {
  if (await currentUser()) redirect("/dashboard");
  return <AuthForm signup={false} recovery={mailEnabled()} />;
}
