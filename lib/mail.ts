import nodemailer from "nodemailer";
import { email, siteOrigin, type Notice } from "./emails.ts";

export function mailEnabled() {
  return Boolean(process.env.SMTP_URL && process.env.MAIL_FROM && siteOrigin());
}
export async function mail(to: string, notice: Notice) {
  if (!mailEnabled()) throw Error("Mail is disabled");
  if (!/^[^\s,;<>@]+@[^\s,;<>@]+$/.test(to)) throw Error("Invalid recipient");
  const smtp = nodemailer.createTransport({
    url: process.env.SMTP_URL!,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  await smtp.sendMail({
    from: process.env.MAIL_FROM,
    to: { address: to, name: "" },
    disableFileAccess: true,
    disableUrlAccess: true,
    ...email(notice, process.env.SITE_URL!),
  });
}
export async function accountNotice(to: string, notice: Notice) {
  try {
    await mail(to, notice);
  } catch {
    console.warn("Account email delivery failed", notice.kind);
  }
}
