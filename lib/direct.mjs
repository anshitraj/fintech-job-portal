import { clean } from "./normalize.mjs";
import { page, postings } from "./career-pages.mjs";
import { listings } from "./listings.mjs";

const feeds = {
  fsb: "https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions/9205887808140_3?cid=19b4f307-f07c-4cac-8e1d-8f63ad69e859&ccId=19000101_000001&lang=en_US",
  m2p: "https://careers.m2pfintech.com/api/job-list",
};
const organizations = {
  razer: "Razer Merchant Services (SG) Pte. Ltd.",
  atlantic: "ATLANTIC COUNCIL OF THE U S INC",
};
const closing =
  /\b(?:this (?:job|role|posting|position|vacancy)(?: posting)? (?:is no longer (?:available|open|accepting)|has (?:been (?:filled|closed)|expired))|no longer accepting applications|applications (?:are|have) closed|job not found|posting has expired)\b/i;
const visible = (html) => clean(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " "));
function between(text, start, end) {
  const i = text.indexOf(start);
  if (i < 0) return "";
  return text.slice(i).split(end)[0].trim();
}
function zoho(html) {
  // Decode Zoho's string literal as data only. Do not execute page scripts.
  const encoded = /var jobs = JSON.parse\('([^']+)'\)/.exec(html)?.[1];
  if (!encoded) return;
  const json = encoded.replace(/\\x([a-f0-9]{2})|\\(.)/gi, (_, n, c) =>
    n ? String.fromCharCode(parseInt(n, 16)) : c,
  );
  return JSON.parse(json)[0];
}
export function readOpening(source, entry, html) {
  const { board, company } = source;
  const [id, title, jobUrl, location, workplaceType] = entry;
  if (!html) return;
  const row = { id, title, jobUrl, location, workplaceType };
  if (["triton", "spartan", "bnb"].includes(board)) {
    const state = /<script id="__NEXT_DATA__"[^>]*>([\s\S]+?)<\/script>/.exec(html)?.[1];
    const job = state && JSON.parse(state).props?.pageProps?.initialState?.jobs?.currentJob;
    if (
      !job ||
      String(job.id) !== id ||
      job.status !== "active" ||
      job.closedAt ||
      job.deactivatedAt ||
      job.visibility !== "visible"
    )
      return;
  }
  if (board === "m2p") {
    const job = JSON.parse(html).data?.find(
      (j) =>
        j.job_id === id &&
        j.post_on_careers_page === 1 &&
        j.job_title === title &&
        j.location_city.includes("Bengaluru"),
    );
    if (!job) return;
    const { experience_from: min, experience_to: max } = job;
    return {
      ...row,
      employmentType: job.employee_type,
      descriptionPlain:
        [job.parent_department, job.department, job.job_code].join(" · ") +
        (min && max ? "\nExperience: " + min + "–" + max + " years." : ""),
    };
  }
  if (board === "fsb") {
    const j = JSON.parse(html);
    if (
      j.itemID !== id ||
      j.clientRequisitionID !== "1453" ||
      j.requisitionTitle?.trim() !== title ||
      !j.requisitionDescription?.includes("First State Bank")
    )
      return;
    return {
      ...row,
      publishedAt: j.postDate,
      descriptionPlain: clean(j.requisitionDescription),
      employmentType: "Full time",
    };
  }
  if (board === "npci") {
    const j = zoho(html);
    if (
      j?.id !== id ||
      !j.Publish ||
      j.Is_Locked ||
      j.Entity !== "NPCI" ||
      j.Posting_Title !== title ||
      j.City !== "Mumbai"
    )
      return;
    return {
      ...row,
      publishedAt: j.Date_Opened,
      employmentType: j.Job_Type,
      descriptionPlain: clean(j.Job_Description),
    };
  }
  const text = visible(html);
  if (closing.test(text)) return;
  const flat = text.replace(/\s+/g, " ");
  if (board === "yeno") {
    // One shared application form. The public careers page lists the hiring teams.
    const openings = /<meta name="description" content="Open roles in ([^."]+)\./i.exec(html)?.[1];
    if (
      !flat.includes("Careers at YeNo") ||
      !flat.includes("We are hiring") ||
      !openings
        ?.toLowerCase()
        .split(/, | and /)
        .includes(title.toLowerCase())
    )
      return;
    const focus = {
      web: "Build market pages and portfolio tools with React and TypeScript.",
      app: "Develop iOS and Android trading features, including onboarding and notifications.",
      design: "Design and test user interfaces for trading and portfolio management.",
      growth: "Run experiments to improve activation and retention among traders.",
      marketing: "Plan product launches and explain prediction markets to new customers.",
      social: "Manage social channels, work with creators and respond to community questions.",
    };
    return {
      ...row,
      employmentType: "Full-time",
      descriptionPlain:
        focus[id] +
        " On YeNo’s careers page, select the " +
        title +
        " role to open its application. Confirm compensation terms with the employer.",
    };
  }
  if (board === "icopax") {
    if (
      !flat.includes("Careers | ICOPAX") ||
      !flat.includes(title + " Product Full-time Remote") ||
      !flat.includes("Send application") ||
      !html.includes('id="apply"')
    )
      return;
    return {
      ...row,
      employmentType: "Full-time",
      descriptionPlain:
        "Remote role on the ICOPAX product team. Select “" +
        title +
        "” in the application form on the careers page. Submit a PDF résumé up to 4 MB.",
    };
  }
  if (
    board === "dpt" ||
    board === "credit91" ||
    board === "wipro" ||
    jobUrl.includes(".keka.com/")
  ) {
    const heading = clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]).replace(/\s+/g, " ");
    if (!heading.includes(board === "dpt" ? title.split(" (")[0] : title)) return;
    if (board === "dpt") {
      if (!flat.includes("Apply by email") || !flat.includes("jobs@dpt.xyz")) return;
      return {
        ...row,
        descriptionPlain: between(text, "Role overview", "Send your CV")
          .replace(/See how to apply[\s\S]*?under How to apply\./, "")
          .replace(/How to apply\s*$/, "")
          .trim(),
      };
    }
    if (board === "credit91") {
      if (!flat.includes("Apply via Google Form") || !flat.includes("Gurugram")) return;
      return {
        ...row,
        employmentType: "Full-time",
        descriptionPlain: between(text, "About the Role", "How to Apply"),
      };
    }
    if (board === "wipro") {
      if (!flat.includes("Apply now") || !flat.includes("Bengaluru, Pune")) return;
      const date = flat.match(/Posting Start Date: (\d+)\/(\d+)\/(\d\d)\b/);
      return {
        ...row,
        publishedAt: date ? "20" + date[3] + "-" + date[1] + "-" + date[2] : undefined,
        descriptionPlain: between(text, "Wipro Limited (NYSE", "Apply now"),
      };
    }
    if (!flat.includes("Apply for this job") || !flat.includes("Bengaluru")) return;
    const content = html
      .split('class="job-description-container')[1]
      ?.split(">")
      ?.slice(1)
      .join(">");
    return {
      ...row,
      employmentType: flat.includes("Full-Time") ? "Full-time" : "",
      descriptionPlain: visible(content || "")
        .split(/Apply for this job|Upload your resume|Upload Resume|Share with someone/i)[0]
        .trim(),
    };
  }
  const job = postings(html).find(
    (j) =>
      j.hiringOrganization?.name?.trim() === (organizations[board] || company) &&
      j.title?.trim() === title,
  );
  if (
    !job &&
    board === "cyclops" &&
    flat.includes(title + " - Cyclops - Career Page") &&
    flat.includes("Submit Application")
  ) {
    return {
      ...row,
      descriptionPlain: between(text, "Role Overview", "Share"),
      employmentType: flat.includes("Full Time") ? "Full time" : "",
    };
  }
  if (!job?.description || job.directApply === false) return;
  if (
    board === "razer" &&
    (job.identifier?.value !== id || job.jobLocation?.address?.addressCountry !== "Singapore")
  )
    return;
  if (
    ["bnb", "spartan", "triton", "cyclops", "bamboo"].includes(board) &&
    !/Submit application/i.test(flat)
  )
    return;
  if (["pine", "decentro", "eko", "onemoney"].includes(board) && !/\bapply\b/i.test(flat)) return;
  if (jobUrl.startsWith("https://binary.so/") && job.identifier?.value !== id) return;
  const descriptionPlain =
    board === "onemoney" ? between(text, "About 1Money", "How to Apply") : clean(job.description);
  const amount = job.baseSalary?.value;
  const salaryRange =
    amount?.unitText === "YEAR" &&
    /^[A-Z]{3}$/.test(job.baseSalary.currency) &&
    !/\bOTE\b/i.test(descriptionPlain) &&
    Number.isFinite(amount.minValue) &&
    Number.isFinite(amount.maxValue)
      ? {
          min: amount.minValue,
          max: amount.maxValue,
          interval: "year",
          currency: job.baseSalary.currency,
        }
      : undefined;
  return {
    ...row,
    descriptionPlain,
    salaryRange,
    employmentType: String(job.employmentType || "").replaceAll("_", " "),
    publishedAt: job.datePosted,
    application_deadline: job.validThrough,
  };
}

export async function directOpenings(source, load = page) {
  const data = new Map(),
    jobs = [];
  const failed = [];
  for (const entry of listings[source.board]) {
    const url = feeds[source.board] || entry[2].split("#")[0];
    try {
      if (!data.has(url)) data.set(url, await load(url));
      let html = data.get(url);
      // Getro occasionally responds with a navigation shell instead of the job detail.
      if (
        html &&
        ["triton", "spartan", "bnb"].includes(source.board) &&
        !html.includes("JobPosting")
      ) {
        html = await load(url);
        if (html && !html.includes("JobPosting") && !closing.test(visible(html)))
          throw Error("Incomplete employer page");
      }
      const job = readOpening(source, entry, html);
      if (job?.descriptionPlain?.trim()) jobs.push(job);
    } catch {
      failed.push(source.key + ":" + entry[0]);
    }
  }
  if (failed.length === listings[source.board].length) throw Error("Cannot read hiring pages");
  if (failed.length) jobs.unavailable = failed;
  return jobs;
}
