import { notFound } from "next/navigation";
import { database } from "../../../lib/database.mjs";
import { date } from "../../../lib/types";
import { currentUser } from "../../../lib/auth";
export const metadata = { title: "Work sample | Fintech Jobs", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  const db = database();
  const work = db.prepare("SELECT * FROM showcase WHERE id=?").get(id);
  if (!work) notFound();
  if (user?.id !== work.owner) db.prepare("UPDATE showcase SET views=views+1 WHERE id=?").run(id);
  return (
    <main className="workroom">
      <article className="wrap folioCard" style={{ maxWidth: 750 }}>
        <small>
          Portfolio · {String(work.author)} · {date(Number(work.created))}
        </small>
        <h1>{String(work.title)}</h1>
        <p style={{ fontSize: 17 }}>{String(work.body)}</p>
        {!!work.url && (
          <a
            className="textLink"
            href={String(work.url)}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
          >
            View project at {new URL(String(work.url)).hostname} ↗
          </a>
        )}
        <small>Published by a member. External links and claims are unverified.</small>
      </article>
    </main>
  );
}
