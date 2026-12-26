import { redirect } from "next/navigation";
import { currentUser } from "../../lib/auth";
import { database } from "../../lib/database.mjs";
import { Portfolio, type Work } from "../../components/Portfolio";
export const metadata = { title: "Portfolio | Fintech Jobs", robots: { index: false } };
export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const items = database()
    .prepare("SELECT id,title,views,body,url FROM showcase WHERE owner=? ORDER BY created DESC")
    .all(user.id) as Work[];
  return <Portfolio name={user.name} items={items.map((i) => ({ ...i }))} />;
}
