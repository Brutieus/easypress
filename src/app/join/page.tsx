import { getSession } from "@/lib/auth";
import { JoinCompanyForm } from "@/components/join-company";

export default async function JoinPage() {
  const session = await getSession();
  return <JoinCompanyForm isSignedIn={Boolean(session)} />;
}
