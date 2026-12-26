import { email } from "../lib/emails.ts";
import { mkdirSync, writeFileSync } from "node:fs";
const base = "https://fintech.example";
const examples = [
  ["Verify email", { kind: "verify", url: base + "/api/auth/verify-email?token=example" }],
  ["Welcome", { kind: "welcome" }],
  ["Reset password", { kind: "reset", url: base + "/reset-password?token=example" }],
  ["Password changed", { kind: "changed" }],
  ["Confirm alerts", { kind: "code", code: "63cd19f2ab08" }],
  [
    "Job matches",
    {
      kind: "updates",
      jobs: [
        {
          id: "example-1",
          title: "Security & Compliance Engineer",
          company: "Decentro",
          location: "Gujarat, India",
          mode: "Remote",
        },
        {
          id: "example-2",
          title: "Associate FinTech Solutions",
          company: "NPCI",
          location: "Mumbai, India",
          mode: "",
        },
        {
          id: "example-3",
          title: "Technical Program Manager, Digital Assets",
          company: "Razer",
          location: "Singapore",
          mode: "",
        },
      ],
      views: 0,
      unsubscribe: "a".repeat(48),
    },
  ],
  ["Portfolio views", { kind: "updates", jobs: [], views: 3, unsubscribe: "b".repeat(48) }],
  [
    "Payment",
    { kind: "payment", plan: "Basic", price: "₹199", note: "Pay once · Lifetime access" },
  ],
];
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const samples = examples.map(([name, item]) => ({ name, ...email(item, base) }));
const output = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>fintech.jobs · Email previews</title>
<style>*{box-sizing:border-box}body{margin:0;font:15px/1.45 Arial;color:#10192b}header{padding:22px 5%;border-bottom:1px solid #e1e6ee;display:flex;align-items:center;gap:14px;flex-wrap:wrap}b{font-size:20px;letter-spacing:-1px}span{color:#2455ed}small{color:#5e687d}main{display:grid;grid-template-columns:230px 1fr;min-height:90vh}nav{padding:30px 15px}button{font:inherit;text-align:left;width:100%;background:none;border:none;padding:13px;border-radius:5px;cursor:pointer;color:#33415b}button[aria-current=true]{color:#1643c9;background:#edf2ff;font-weight:600}section{background:#f3f5f9;padding:28px 0}article{display:none}article.on{display:block}iframe{border:0;width:100%;height:900px}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:24px;margin:5% auto;max-width:540px;background:#fff}label{margin-left:auto}body.text iframe,body:not(.text) pre{display:none} @media(max-width:720px){main{display:block}nav{display:grid;grid-template-columns:1fr 1fr;padding:12px}section{padding:0}label{margin:0}}</style>
<header><b>fintech<span>.jobs</span></b> Email previews <small>Sample data · Delivery off</small><label><input type=checkbox onchange="document.body.classList.toggle('text',this.checked)">Plain text</label></header>
<main><nav>${samples.map(({ name }) => "<button>" + name + "</button>").join("")}</nav><section>${samples.map(({ name, html, text }) => '<article><iframe sandbox title="' + name + '" srcdoc="' + escape(html.replaceAll(/href="[^"]+"/g, 'href="#"')) + '"></iframe><pre>' + escape(text) + "</pre></article>").join("")}</section></main>
<script>const buttons=[...document.querySelectorAll("button")],panes=[...document.querySelectorAll("article")];buttons.forEach((b,i)=>b.onclick=()=>{buttons.forEach((v,k)=>{v.setAttribute("aria-current",k===i);panes[k].classList.toggle("on",k===i)})});buttons[0].click();</script></html>`;
mkdirSync("previews", { recursive: true });
writeFileSync("previews/Email-previews.html", output);
console.log("Created previews/Email-previews.html");
