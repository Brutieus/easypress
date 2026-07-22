import { getSession } from "@/lib/auth";
import { JoinCompanyForm } from "@/components/join-company";
import { normalizeInviteCode } from "@/lib/invite-format";

export default async function JoinWithCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const session = await getSession();
  const { code } = await params;
  return (
    <JoinCompanyForm
      initialCode={normalizeInviteCode(decodeURIComponent(code))}
      isSignedIn={Boolean(session)}
    />
  );
}
