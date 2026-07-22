"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, FieldError, Input, Label } from "./ui";
import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

export function SignInForm({ nextPath = "/app" }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Sign in failed.");
      setLoading(false);
      return;
    }
    router.push(nextPath || "/app");
    router.refresh();
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to Easy Press.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <FieldError message={error} />
        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-400">
        New shop?{" "}
        <Link href="/sign-up" className="text-orange-300 hover:text-orange-200">
          Get Started
        </Link>
        {" · "}
        <Link href="/join" className="text-orange-300 hover:text-orange-200">
          Join with code
        </Link>
      </p>
    </AuthShell>
  );
}

export function SignUpForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [noCompany, setNoCompany] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [existsPrompt, setExistsPrompt] = useState<{
    organizationId: string;
    organizationName: string;
  } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setExistsPrompt(null);

    const res = await fetch("/api/auth/sign-up", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        companyName: noCompany ? "" : companyName,
        noCompany,
        email,
        password,
      }),
    });
    const data = await res.json();

    if (res.status === 409 && data.code === "COMPANY_EXISTS") {
      setExistsPrompt({
        organizationId: data.organizationId,
        organizationName: data.organizationName,
      });
      setLoading(false);
      return;
    }

    if (!res.ok) {
      setError(data.error || "Sign up failed.");
      setLoading(false);
      return;
    }

    router.push("/app");
    router.refresh();
  }

  async function requestJoin() {
    if (!existsPrompt) return;
    setLoading(true);
    setError(null);
    const res = await fetch("/api/join-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId: existsPrompt.organizationId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not request join.");
      setLoading(false);
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <AuthShell
      title="Get Started"
      subtitle="Create your account. Company is optional."
    >
      {existsPrompt ? (
        <div className="space-y-4">
          <p className="text-sm text-zinc-200">
            <span className="font-semibold text-orange-200">
              “{existsPrompt.organizationName}”
            </span>{" "}
            already exists.
          </p>
          <p className="text-sm text-zinc-400">
            Your account was created. Request to join this company (owner must
            approve), or go to Settings and use a different company name.
          </p>
          <FieldError message={error} />
          <Button
            type="button"
            className="w-full"
            size="lg"
            disabled={loading}
            onClick={() => void requestJoin()}
          >
            {loading ? "Requesting…" : "Request to join"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => {
              setExistsPrompt(null);
              setCompanyName("");
              router.push("/app/settings");
              router.refresh();
            }}
          >
            Use a different name
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Your name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex"
              required
            />
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-zinc-950/40 px-3 py-3 text-sm text-zinc-200">
            <input
              type="checkbox"
              className="size-4 rounded border-white/20 bg-zinc-900 text-orange-500 focus:ring-orange-400"
              checked={noCompany}
              onChange={(e) => {
                setNoCompany(e.target.checked);
                if (e.target.checked) setCompanyName("");
              }}
            />
            No company — I’ll join or create one later
          </label>

          <div>
            <Label htmlFor="company">Company name</Label>
            <Input
              id="company"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Acme Sublimation"
              disabled={noCompany}
              required={!noCompany}
              className={cn(noCompany && "cursor-not-allowed opacity-40")}
            />
            <p className="mt-1.5 text-xs text-zinc-500">
              If this name is already taken, you can request to join that company.
            </p>
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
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
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <FieldError message={error} />
          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? "Creating…" : "Create account"}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-zinc-400">
        Already have an account?{" "}
        <Link href="/sign-in" className="text-orange-300 hover:text-orange-200">
          Sign in
        </Link>
        {" · "}
        <Link href="/join" className="text-orange-300 hover:text-orange-200">
          Join with code
        </Link>
      </p>
    </AuthShell>
  );
}

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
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
          <h1 className="text-2xl font-semibold text-white">{title}</h1>
          <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
        </div>
        <Card className="p-6">{children}</Card>
      </div>
    </div>
  );
}
