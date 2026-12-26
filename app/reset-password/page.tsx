import { mailEnabled } from "../../lib/mail";
import { ResetPassword } from "../../components/ResetPassword";
export const metadata = {
  title: "Reset password | fintech.jobs",
  robots: { index: false },
  referrer: "no-referrer" as const,
};
export const dynamic = "force-dynamic";
export default function Page() {
  return <ResetPassword enabled={mailEnabled()} />;
}
