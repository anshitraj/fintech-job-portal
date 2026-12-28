import { Directory } from "../../components/Directory";
import { pageMeta } from "../../lib/seo";
export const dynamic = "force-dynamic";
export function generateMetadata() {
  return pageMeta(
    "/jobs",
    "Explore jobs | Fintech Jobs",
    "Filter finance, banking and crypto job openings by role, location, work mode and pay.",
  );
}
export default function JobsPage() {
  return <Directory />;
}
