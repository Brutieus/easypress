"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, FieldError, Input, Label } from "./ui";
import { Flame } from "lucide-react";
import { normalizeInviteCode } from "@/lib/invite-format";

export function JoinCompanyForm({
  initialCode = "",
  isSignedIn,
}: {
  initialCode?: string;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);

  useEffect(() => {
    if (!initialCode) return;
    void lookup(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  async function lookup(raw: string) {
    const normalized = normalizeInviteCode(raw);
    if (normalized.replace("-", "").length < 8) {
      setCompanyName(null);
      return;
    }
    setLookingUp(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/invite/lookup?code=${encodeURIComponent(normalized)}`,
      );
      const data = await res.json();
      if (!res.ok) {
        setCompanyName(null);
        setError(data.error || "Invalid invite code.");
      } else {
        setCompanyName(data.companyName);
        setCode(data.code);
        setError(null);
      }
    } catch {
      setError("Could not check invite code.");
    } finally {
      setLookingUp(false);
    }
  }

  async function joinAsMember(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/invite/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not join.");
        setLoading(false);
        return;
      }
      router.push("/app");
      router.refresh();
    } catch {
      setError("Network error.");
      setLoading(false);
    }
  }

  async function signUpAndJoin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/sign-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, inviteCode: code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign up failed.");
        setLoading(false);
        return;
      }
      router.push("/app");
      router.refresh();
    } catch {
      setError("Network error.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link
            href="/"
            className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/30"
          >
            <Flame className="size-6" />
          </Link>
          <h1 className="text-2xl font-semibold text-white">Join a company</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Enter the invite code from your shop owner or admin.
          </p>
        </div>

        <Card className="space-y-5 p-6">
          <div>
            <Label htmlFor="code">Invite code</Label>
            <Input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onBlur={() => void lookup(code)}
              placeholder="ABCD-1234"
              className="font-mono tracking-widest"
              autoComplete="off"
            />
            {lookingUp && (
              <p className="mt-1.5 text-sm text-zinc-500">Checking code…</p>
            )}
            {companyName && (
              <p className="mt-1.5 text-sm text-emerald-300">
                Joining <span className="font-medium">{companyName}</span>
              </p>
            )}
          </div>

          {isSignedIn ? (
            <form onSubmit={joinAsMember} className="space-y-4">
              <FieldError message={error} />
              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={loading || !companyName}
              >
                {loading ? "Joining…" : "Join company"}
              </Button>
            </form>
          ) : (
            <form onSubmit={signUpAndJoin} className="space-y-4">
              <div>
                <Label htmlFor="name">Your name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">Password (min 8 characters)</Label>
                <Input
                  id="password"
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <FieldError message={error} />
              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={loading || !companyName}
              >
                {loading ? "Creating account…" : "Create account & join"}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-zinc-500">
            {isSignedIn ? (
              <>
                Wrong account?{" "}
                <button
                  type="button"
                  className="text-orange-300 hover:text-orange-200"
                  onClick={async () => {
                    await fetch("/api/auth/sign-out", { method: "POST" });
                    router.refresh();
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link
                  href={`/sign-in?next=${encodeURIComponent(`/join/${code || ""}`)}`}
                  className="text-orange-300 hover:text-orange-200"
                >
                  Sign in
                </Link>
                {" · "}
                <Link href="/sign-up" className="text-orange-300 hover:text-orange-200">
                  Start a new company
                </Link>
              </>
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
