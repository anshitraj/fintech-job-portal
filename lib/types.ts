export type Job = {
  id: string;
  company: string;
  domain: string;
  sector: string;
  title: string;
  location: string;
  region: string;
  mode: string;
  type: string;
  level: string;
  posted: number | null;
  first: number;
  checked: number;
  skills: string;
  visa: number;
  low: number | null;
  high: number | null;
  currency: string | null;
};
export type PayRates = { time: number; rates: Record<string, number> };
export type Report = {
  total: number;
  employers: number;
  markets: number;
  remote: number;
  paid: number;
  checked: number;
  india: number;
  fx: PayRates;
  failed: number;
  enabled: boolean;
};
export const count = (n: number) => n.toLocaleString("en-US");
export function date(n: number) {
  return new Date(n).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function since(time: number | null, now: number) {
  if (!time) return "";
  const hours = Math.max(0, Math.floor((now - time) / 3600000));
  if (hours < 1) return "Less than an hour ago";
  if (hours < 24) return hours + " hour" + (hours === 1 ? "" : "s") + " ago";
  const days = Math.floor(hours / 24);
  if (days < 60) return days + " day" + (days === 1 ? "" : "s") + " ago";
  return date(time);
}
export function convert(job: Job, fx: PayRates, code: string) {
  if (!job.currency || !job.high || !job.low) return;
  const from = job.currency;
  const ratio = code === "Original" || code === from ? 1 : fx.rates[code] / fx.rates[from];
  if (!ratio) return;
  const currency = code === "Original" ? from : code;
  const fmt = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    maximumFractionDigits: 0,
  });
  return {
    top: job.high * ratio,
    label:
      (currency === from ? "" : "≈ ") +
      currency +
      " " +
      fmt.format(job.low * ratio) +
      (job.high === job.low ? "" : " – " + fmt.format(job.high * ratio)),
  };
}
