"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy } from "lucide-react";
export type Work = { title: string; views: number; body: string; url: string; id: string };
export function Portfolio({ name, items }: { name: string; items: Work[] }) {
  const router = useRouter();
  const [status, set] = useState("");
  const [busy, run] = useState(false);
  async function save(payload: object) {
    run(true);
    try {
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        set(data.error);
        return false;
      }
      set(data.id ? "Published. Copy the link to share it." : "Removed. The old link no longer works.");
      router.refresh();
      return true;
    } catch {
      set("Could not save. Please retry.");
      return false;
    } finally {
      run(false);
    }
  }
  return (
    <main className="workroom">
      <div className="wrap">
        <a className="textLink" href="/dashboard">
          <ArrowLeft size={16} />
          Dashboard
        </a>
        <div className="toolLinks">
          <h1>Portfolio</h1>
        </div>
        <p>Share a portfolio or a project with a hiring team. Each page has its own link.</p>
        <div className="studioGrid">
          <form
            className="workPanel"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              if (await save({ action: "publish", ...Object.fromEntries(new FormData(form)) }))
                form.reset();
            }}
          >
            <h2>New page</h2>
            <label>
              Page title
              <input name="title" maxLength={120} required placeholder="Merchant risk dashboard" />
            </label>
            <label>
              Your work
              <textarea
                name="body"
                maxLength={7000}
                required
                rows={8}
                placeholder="What problem did you solve? What changed as a result?"
              />
            </label>
            <label>
              Project link (optional)
              <input name="url" type="url" maxLength={500} placeholder="https://" />
            </label>
            <p>This page and your name, {name}, will be public. Leave out confidential information.</p>
            <button disabled={busy} className="btn blue">
              Publish page
            </button>
          </form>
          <div className="previewPane">
            {status && (
              <p className="statusNote" role="status">
                {status}
              </p>
            )}
            {!items.length && (
              <div className="folioCard">
                <h2>Your pages</h2>
                <p>Published work and page views will appear here.</p>
              </div>
            )}
            {items.map((i) => (
              <article key={i.id} className="folioCard">
                <small>{i.views} page views</small>
                <h3>{i.title}</h3>
                <p>
                  {i.body.slice(0, 220)}
                  {i.body.length > 220 ? "…" : ""}
                </p>
                <div className="toolLinks">
                  <a href={"/work/" + i.id} target="_blank" className="textLink" rel="noreferrer">
                    View page ↗
                  </a>
                  <button
                    className="btn plain"
                    onClick={async () => {
                      const url = location.origin + "/work/" + i.id;
                      try {
                        await navigator.clipboard.writeText(url);
                        set("Copied link");
                      } catch {
                        set(url);
                      }
                    }}
                  >
                    <Copy size={16} />
                    Copy link
                  </button>
                  <button
                    className="textLink"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Remove this public page and disable its link?"))
                        save({ action: "remove", id: i.id });
                    }}
                  >
                    Unpublish
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
