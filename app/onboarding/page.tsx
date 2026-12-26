import { redirect } from "next/navigation";
import { currentUser } from "../../lib/auth";
import { database } from "../../lib/database.mjs";
import { Onboarding } from "../../components/Onboarding";
export const metadata = { title: "Your job preferences | Fintech Jobs", robots: { index: false } };
export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  if (database().prepare("SELECT 1 FROM onboarding WHERE owner=?").get(user.id)) redirect("/dashboard");
  return <Onboarding uid={user.id} />;
}
