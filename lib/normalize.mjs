import { listings } from "./listings.mjs";
import he from "he";

const regions = new Intl.DisplayNames(["en"], { type: "region" });
const markets = [
  [
    "India",
    /\b(India|Bengaluru|Bangalore|Mumbai|Delhi|Noida|Gurugram|Gurgaon|Chennai|Hyderabad|Pune|Kolkata|Jaipur|Ahmedabad|Chandigarh|Karnataka|Maharashtra|Kerala|Lucknow)\b/i,
  ],
  [
    "United Kingdom",
    /\b(UK|United Kingdom|England|London|Scotland|Wales|Edinburgh|Glasgow|Manchester|Cardiff|Birmingham|Leeds|Knutsford|Northampton|Liverpool|Bristol)\b/i,
  ],
  ["United Arab Emirates", /\b(Dubai|Abu Dhabi|UAE|Emirates)\b/i],
  [
    "Canada",
    /\b(Canada|Toronto|Calgary|Montr[eé]al|Ottawa|Vancouver|CAN|Quebec|Ontario|British Columbia|Alberta)\b/i,
  ],
  [
    "United States",
    /\b(US|USA|United States|U\.S\.|New York|NYC|San Francisco|Dallas|Chicago|Boston|Austin|Miami|Palo Alto|Denver|Atlanta|Los Angeles|Seattle|California|Texas|Washington|Charlotte|Salt Lake City|Philadelphia|New Jersey|Wilmington|Delaware|Sunnyvale|Menlo Park|San Mateo)\b|,\s*(CA|NY|IL|TX|NJ|WA|NC|FL|PA|GA|VA|MA|UT|AZ|OH|MD|CT|CO|DE)\b/i,
  ],
  ["Australia", /Sydney|Melbourne|Brisbane|Australia/i],
  ["Ireland", /Dublin|Ireland/i],
  ["Germany", /Munich|Berlin|Frankfurt|Hamburg|Germany/i],
  ["France", /Paris|France/i],
  ["Brazil", /Brazil|Brasil|S.o Paulo|Rio de Janeiro/i],
  ["Netherlands", /Amsterdam|Netherlands/i],
  ["Japan", /Japan|Tokyo/i],
  ["Spain", /Spain|Madrid|Barcelona/i],
  ["Switzerland", /Z.r[iu]ch|Geneva|Switzerland/i],
  ["Poland", /Warsaw|Poland|Krak.w/i],
  ["China", /Shanghai|Beijing|Shenzhen|China/i],
  ["Mexico", /Mexico|M.xico/i],
  ["Portugal", /Lisbon|Portugal|Porto\b/i],
  ["Israel", /Tel Aviv|Israel/i],
  ["South Africa", /Cape Town|Johannesburg|South Africa/i],
  ["Indonesia", /Indonesia|Jakarta/i],
];
const countries = [
  ...new Set(
    Array.from({ length: 676 }, (_, i) =>
      String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26)),
    )
      .map((code) => regions.of(code))
      .filter((x) => x.length > 3),
  ),
];
const countryPattern = new RegExp("\\b(" + countries.join("|") + ")\\b", "i");
function regionFor(location, country) {
  if (/^[a-z]{2}$/i.test(country || "")) return regions.of(country.toUpperCase());
  if (country && country.length > 3) return country;
  const place = location.match(countryPattern)?.[1];
  return (
    markets.find(([, pattern]) => pattern.test(location))?.[0] ||
    countries.find((c) => c.toLowerCase() === place?.toLowerCase()) ||
    ""
  );
}

export function clean(raw = "") {
  return he
    .decode(
      he
        .decode(raw)
        .replace(/<(?:br|\/p|\/li|\/h\d|\/div)\b[^>]*>/gi, "\n")
        .replace(/<li\b[^>]*>/gi, "• ")
        .replace(/<[^>]*>/g, " "),
    )
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
function levelFor(t) {
  if (/\bintern(ship)?\b|apprentice|estágio/i.test(t)) return "Internship";
  if (/chief |director|head of|vice president|\b(s?vp|avp|cfo|ceo|cto)\b/i.test(t))
    return "Executive";
  if (/lead\b|principal|staff\b|managing |manager of/i.test(t)) return "Lead";
  if (/senior|\bsr\b|manager|\biii\b/i.test(t)) return "Senior";
  if (/junior|\bjr\b|graduate|entry.level|early career|new grad/i.test(t)) return "Entry level";
  if (/\bii\b|mid.level|intermediate/i.test(t)) return "Mid-level";
  return "";
}

function pay(j, description, region) {
  const salary =
    j.compensation?.summaryComponents?.find(
      (c) => c.compensationType === "Salary" && c.interval === "1 YEAR",
    ) ||
    j.compensation?.compensationTiers
      ?.flatMap((t) => t.components || [])
      .find((c) => c.compensationType === "Salary" && c.interval === "1 YEAR");
  if (salary?.minValue >= 10000 && salary.maxValue >= salary.minValue)
    return [salary.minValue, salary.maxValue, salary.currencyCode];
  const range = j.salaryRange;
  if (range?.min >= 10000 && range.max >= range.min && /year|annual/i.test(range.interval))
    return [range.min, range.max, range.currency];
  if (!j.content) return [];
  const pattern =
    /(?:(USD|CAD|AUD|SGD|INR|EUR|GBP|BRL|HKD)\s*)?([$£€₹])\s*([\d,]{4,})\s*(?:to|[-–—])\s*[$£€₹]?\s*([\d,]{4,})\s*(USD|CAD|AUD|SGD|INR|EUR|GBP|BRL|HKD)?/gi;
  const bands = [];
  for (const match of description.matchAll(pattern)) {
    const [full, before, sym, a, b, after] = match;
    const currency = (
      before ||
      after ||
      { "£": "GBP", "€": "EUR", "₹": "INR" }[sym] ||
      (region === "United States" ? "USD" : null)
    )?.toUpperCase();
    const min = Number(a.replaceAll(",", "")),
      max = Number(b.replaceAll(",", ""));
    const context = description.slice(
      Math.max(0, match.index - 110),
      match.index + full.length + 65,
    );
    if (
      !currency ||
      min < 10000 ||
      max < min ||
      max > min * 5 ||
      /per month|monthly|\/mo\b|per hour|sign.on bonus/i.test(context)
    )
      continue;
    if (!/year|annual|base|pay|salary|compensation|zone|range|USD|CAD|GBP/i.test(context)) continue;
    bands.push([min, max, currency]);
  }
  if (!bands.length) return [];
  const same = bands.filter((b) => b[2] === bands[0][2]);
  return [Math.min(...same.map((b) => b[0])), Math.max(...same.map((b) => b[1])), bands[0][2]];
}

export function normalize(source, j, rates, now) {
  const { provider: p, board, company, sector, domain, key } = source;
  if (key === "a-hyperbolic" && j.title !== "MTS - Compute Market") return;
  if (key === "a-ElevenLabs" && !/payments engineering/i.test(j.title)) return;
  const title = he
    .decode(j.title || j.text || j.name || "")
    .replace(key === "g-pay2dc" ? /^\d+\.\s*/ : /^["“](?=[A-Z])/, "")
    .trim()
    .replace(/\s+/g, " ");
  const expires = Date.parse(j.application_deadline) || null;
  if (source.startup && j.application_deadline && !expires) return;
  if (
    !title ||
    j.isListed === false ||
    (expires && expires <= now) ||
    /talent (network|pool|community)|interest form|private event|networking event|invite only|register your interest|general application|future opportunities|expression of interest|open application|banco de talentos|join our talent|evergreen|speculative application|don.t see|test posting|submit your resume/i.test(
      title,
    )
  )
    return;
  let id = j.id,
    url = j.absolute_url || j.jobUrl || j.hostedUrl;
  let location =
    j.location?.name ||
    j.categories?.allLocations?.join("; ") ||
    j.categories?.location ||
    j.location ||
    "";
  let country = j.address?.postalAddress?.addressCountry || j.country;
  let mode = j.workplaceType || j.remoteType || "";
  let type =
    j.employmentType || j.categories?.commitment || j.typeOfEmployment?.label || j.timeType || "";
  let posted =
    Date.parse(j.first_published || j.publishedAt || j.releasedDate) || j.createdAt || null;
  let description =
    j.descriptionPlain || j.descriptionBodyPlain || clean(j.content || j.description || "");
  if (p === "a")
    location = [location, ...(j.secondaryLocations || []).map((l) => l.location)]
      .filter(Boolean)
      .join("; ");
  if (p === "l")
    description = [
      description,
      ...(j.lists || []).map((l) => l.text + "\n" + clean(l.content)),
      j.additionalPlain,
    ]
      .filter(Boolean)
      .join("\n\n");
  // Do not advertise placeholder cards with no description from the payments board.
  if (key === "l-paytmpayments" && description.trim().length < 10) return;
  if (p === "s") {
    const loc = j.location || {};
    country = loc.country;
    location = loc.fullLocation?.replace(/,\s*,/g, ",") || loc.city || "";
    mode = loc.remote ? "Remote" : loc.hybrid ? "Hybrid" : "";
    url = "https://jobs.smartrecruiters.com/" + board + "/" + id;
  }
  if (p === "w") {
    const [domain, site] = board.split("/");
    id = j.externalPath.split("_").at(-1);
    url = "https://" + domain + ".myworkdayjobs.com/en-US/" + site + j.externalPath;
    location = j.locationsText || "";
    const days = j.postedOn?.match(/(\d+) Days? Ago/);
    posted = /today/i.test(j.postedOn)
      ? now - 3600000
      : /yesterday/i.test(j.postedOn)
        ? now - 86400000
        : days
          ? now - Number(days[1]) * 86400000
          : null;
  }
  if (!id || !/^https?:\/\//.test(url) || posted > now + 86400000) return;
  url = url.replace(/^http:/, "https:");
  const target = URL.parse(url);
  if (p === "y" && target?.pathname !== "/" + id) return;
  if (p === "u" && target?.pathname !== "/j/" + id) return;
  if (p === "k" && !target?.pathname.startsWith("/" + board + "/" + id + "-")) return;
  if (p === "t" && !target?.pathname.startsWith("/jobs/" + id + "-")) return;
  if (p === "b" && !target?.pathname.startsWith("/p/" + id + "-")) return;
  const providerHosts = {
    m: [board + ".careers-page.com"],
    yc: ["www.ycombinator.com"],
    u: ["apply.workable.com"],
    y: ["binary.so"],
    k: ["careers.kula.ai"],
    t: [board],
    b: [board + ".breezy.hr"],
    a: ["jobs.ashbyhq.com"],
    l: ["jobs.lever.co"],
    s: ["jobs.smartrecruiters.com"],
    w: [board.split("/")[0] + ".myworkdayjobs.com"],
    g: ["job-boards.greenhouse.io", "job-boards.eu.greenhouse.io", "boards.greenhouse.io"],
  };
  if (!target || target.protocol !== "https:" || target.username || target.password || target.port)
    return;
  if (p === "d" && !listings[board]?.some(([jobId, , link]) => jobId === id && link === url))
    return;
  const host = target.hostname;
  if (source.startup && (p === "a" || p === "l")) {
    const site = p === "a" ? "jobs.ashbyhq.com" : "jobs.lever.co";
    if (host !== site || target.pathname !== "/" + board + "/" + id) return;
  }
  if (
    source.startup &&
    p === "g" &&
    providerHosts.g.includes(host) &&
    target.pathname !== "/" + board + "/jobs/" + id
  )
    return;
  if (p === "m" && (host !== board + ".careers-page.com" || target.pathname !== "/jobs/" + id))
    return;
  if (
    p === "yc" &&
    (host !== "www.ycombinator.com" ||
      !target.pathname.startsWith("/companies/" + board + "/jobs/") ||
      !/^[\w-]+$/.test(target.pathname.split("/").at(-1)))
  )
    return;
  if (["k", "t", "b", "y", "u"].includes(p) && !providerHosts[p].includes(host)) return;
  if (!(
    p === "d" ||
    providerHosts[p]?.includes(host) ||
    host === domain ||
    host.endsWith("." + domain) ||
    (key === "g-oscar" && host === "oscarhealth.com")
  ))
    return;
  if (
    /(?:send|pay|deposit) (?:a |the )?(?:refundable )?(?:application|processing|training|interview) fee (?:to|before)|transfer (?:money|funds) to (?:secure|reserve) (?:your|an) (?:interview|position)/i.test(
      description,
    )
  )
    return;
  if (typeof location !== "string" || /^location$/i.test(location)) {
    location = (j.offices || [])
      .map((o) => o.location || o.name?.replace(/ Locations$/i, ""))
      .filter(Boolean)
      .join("; ");
  }
  if (key === "g-pay2dc") location = location.replace(/,\s*/g, ", ");
  const region = regionFor(location, country);
  const level = levelFor(title);
  const context = title + " " + location;
  if (!mode || mode === "unspecified") {
    mode = /hybrid/i.test(context)
      ? "Hybrid"
      : /\bremote\b/i.test(context)
        ? "Remote"
        : /on[ -]?site|in.office/i.test(context)
          ? "On-site"
          : /hybrid (work|role|position|model|schedule|environment)|#LI-Hybrid/i.test(description)
            ? "Hybrid"
            : /fully remote|remote.first|#LI-Remote/i.test(description)
              ? "Remote"
              : "";
  }
  mode =
    { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" }[
      mode.toLowerCase().replace(/[ -]/g, "")
    ] || "";
  type =
    level === "Internship"
      ? "Internship"
      : /full.?time|permanent/i.test(type)
        ? "Full-time"
        : /part.?time/i.test(type)
          ? "Part-time"
          : /contract|fixed.term|temporary/i.test(type + " " + title)
            ? "Contract"
            : /intern/i.test(type)
              ? "Internship"
              : "";
  const [low, high, currency] = pay(j, description, region);
  const usd = rates[currency] ? high / rates[currency] : null;
  const skills = Array.from(
    new Set(
      description
        .toLowerCase()
        .match(
          /\b(?:javascript|typescript|react|angular|golang|go|kafka|redis|terraform|prometheus|grafana|spring boot|mysql|mongodb|grpc|graphql|django|python|pandas|java|rust|solidity|c\+\+|ruby|kotlin|swift|sql|postgresql|node|aws|gcp|azure|kubernetes|docker|spark|excel|tableau|figma|salesforce|kyc|aml|fraud|risk|compliance|audit|blockchain|payments|defi|trading|accounting|marketing|sales|operations|analytics|machine learning|product management|design|credit|lending|security|partnerships|treasury|recruiting)\b/g,
        ),
    ),
  ).join(" ");
  const visa = Number(
    /\b(we (?:do )?(?:provide|offer) (?:work )?visa sponsorship|visa sponsorship (?:is )?available|we can sponsor (?:work )?visas)\b/i.test(
      description,
    ) && !/not (?:able to )?sponsor|unable to sponsor|no visa sponsorship/i.test(description),
  );
  return [
    key + ":" + id,
    key,
    company,
    domain,
    sector,
    title,
    location || region || "",
    region,
    mode,
    type,
    level,
    posted,
    now,
    expires,
    url,
    description.slice(0, 26000),
    low ?? null,
    high ?? null,
    currency ?? null,
    usd,
    skills,
    visa,
  ];
}
