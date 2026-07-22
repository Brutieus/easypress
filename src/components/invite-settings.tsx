"use client";

import { useEffect, useState } from "react";
import { Button, Card } from "./ui";
import { Check, Copy, RefreshCw, Users } from "lucide-react";

export function InviteSettings({
  inviteCode,
  companyName,
  canManage,
}: {
  inviteCode: string;
  companyName: string;
  canManage: boolean;
  team?: { name: string; email: string; role: string }[];
}) {
  const [code, setCode] = useState(inviteCode);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Must match server HTML on first paint — set origin only after mount
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const path = `/join/${encodeURIComponent(code)}`;
  const inviteLink = origin ? `${origin}${path}` : path;

  async function copy(kind: "code" | "link") {
    const text =
      kind === "code"
        ? code
        : origin
          ? inviteLink
          : `${window.location.origin}${path}`;
    await navigator.clipboard.writeText(text);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  }

  async function regenerate() {
    if (
      !confirm(
        "Generate a new invite code? The old code and link will stop working.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/invite/regenerate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not regenerate code.");
        return;
      }
      setCode(data.inviteCode);
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4 p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-300">
            <Users className="size-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Invite team
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Share this code or link so teammates can join{" "}
              <span className="text-zinc-200">{companyName}</span>. No email setup
              needed — text it, Slack it, or say it at the press.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-950/50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Invite code
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-[0.2em] text-orange-200">
            {code}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void copy("code")}
            >
              {copied === "code" ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {copied === "code" ? "Copied" : "Copy code"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void copy("link")}
            >
              {copied === "link" ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {copied === "link" ? "Copied" : "Copy invite link"}
            </Button>
            {canManage && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => void regenerate()}
              >
                <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} />
                New code
              </Button>
            )}
          </div>
          {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        </div>

        <p className="text-xs text-zinc-500">
          Link looks like:{" "}
          <span className="break-all text-zinc-400">{inviteLink}</span>
        </p>
      </Card>

    </div>
  );
}
