import Image from "next/image";
import skyline from "../public/city.png";
import { ArrowUpRight, BriefcaseBusiness, Globe2, Building2 } from "lucide-react";
import { count, type Report } from "../lib/types";
export function Results({ stats, full = false }: { stats: Report; full?: boolean }) {
  return (
    <section className="wrap block market">
      <div className="sectionTop">
        {full ? <h1>Results</h1> : <h2>The job market</h2>}
        {!full && (
          <a href="/results" className="textLink">
            View results <ArrowUpRight size={17} />
          </a>
        )}
      </div>
      <p>Open roles across {count(stats.employers)} employers, from local teams to global banks.</p>
      <div className="figures">
        <a href="/jobs" className="city">
          <Image fill alt="" sizes="(max-width: 890px) 90vw, 550px" src={skyline} />
          <span>
            <BriefcaseBusiness />
            All openings
          </span>
          <strong>{count(stats.total)}</strong>jobs worldwide
        </a>
        <a href="/jobs?mode=Remote">
          <span>
            <Globe2 />
            Remote
          </span>
          <strong>{count(stats.remote)}</strong>remote roles
        </a>
        <a href="/jobs?region=India">
          <span>
            <Building2 />
            India
          </span>
          <strong>{count(stats.india)}</strong>jobs in India
        </a>
      </div>
    </section>
  );
}
