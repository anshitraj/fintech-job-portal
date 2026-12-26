import { currentUser } from "../../lib/auth";
import { redirect } from "next/navigation";
import { Dashboard } from "../../components/Dashboard";
export const metadata = { title: "Dashboard | Fintech Jobs", robots: { index: false } };
export default async function Page() {
  if (!(await currentUser())) redirect("/signin");
  return <Dashboard />;
}
