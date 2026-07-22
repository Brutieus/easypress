import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { SignUpForm } from "@/components/auth-forms";

export default async function SignUpPage() {
  const session = await getSession();
  if (session) redirect("/app");
  return <SignUpForm />;
}
