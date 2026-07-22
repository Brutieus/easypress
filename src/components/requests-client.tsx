"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PendingRequestItem } from "@/lib/requests";
import { Button, Card } from "./ui";
import { Check, Trash2, UserPlus, X } from "lucide-react";

export function RequestsClient({ items }: { items: PendingRequestItem[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(
    id: string,
    type: "delete" | "join",
    action: "approve" | "deny",
  ) {
    setBusyId(id);
    setError(null);
    const res = await fetch(`/api/requests/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not process request.");
      setBusyId(null);
      return;
    }
    router.refresh();
    setBusyId(null);
  }

  if (items.length === 0) {
    return (
      <Card className="px-6 py-16 text-center text-zinc-400">
        No pending requests.
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      {items.map((item) => (
        <Card key={`${item.type}-${item.id}`} className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex gap-3">
              <div
                className={
                  item.type === "delete"
                    ? "flex size-10 items-center justify-center rounded-xl bg-red-500/15 text-red-300"
                    : "flex size-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300"
                }
              >
                {item.type === "delete" ? (
                  <Trash2 className="size-5" />
                ) : (
                  <UserPlus className="size-5" />
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {item.type === "delete" ? "Delete recipe" : "Join company"}
                </p>
                <p className="text-lg font-medium text-white">
                  {item.type === "delete"
                    ? item.title
                    : `${item.requesterName} wants to join`}
                </p>
                <p className="text-sm text-zinc-400">
                  {item.requesterName} · {item.requesterEmail}
                </p>
                {item.note ? (
                  <p className="mt-1 text-sm text-zinc-500">“{item.note}”</p>
                ) : null}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={busyId === item.id}
                onClick={() => void act(item.id, item.type, "approve")}
              >
                <Check className="size-4" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busyId === item.id}
                onClick={() => void act(item.id, item.type, "deny")}
              >
                <X className="size-4" />
                Deny
              </Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
