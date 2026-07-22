import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Button } from "@/components/ui";
import { Flame, Image as ImageIcon, Search, Smartphone } from "lucide-react";

export default async function LandingPage() {
  const session = await getSession();
  if (session) redirect("/app");

  return (
    <div className="relative flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2 font-semibold tracking-tight text-white">
          <span className="flex size-9 items-center justify-center rounded-xl bg-orange-500 text-white shadow-lg shadow-orange-500/30">
            <Flame className="size-5" />
          </span>
          Easy Press
        </div>
        <div className="flex items-center gap-2">
          <Button href="/sign-in" variant="ghost">
            Sign in
          </Button>
          <Button href="/sign-up">Get Started</Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-20 pt-10">
        <section className="max-w-3xl">
          <p className="mb-4 inline-flex rounded-full bg-orange-500/10 px-3 py-1 text-sm font-medium text-orange-200 ring-1 ring-orange-400/20">
            Built for sublimation & DTF shops
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-white md:text-6xl">
            Heat pressing made easy.
            <span className="block text-orange-300">
              The right setting every time.
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-zinc-400">
            Easy Press is your company recipe vault for heat, time, pressure, peel,
            pre-press, second press, and reference photos/videos — so the whole
            team presses the same way every time.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/sign-up" size="lg">
              Get Started
            </Button>
            <Button href="/join" size="lg" variant="secondary">
              Join with code
            </Button>
            <Button href="/sign-in" size="lg" variant="ghost">
              Sign in
            </Button>
          </div>
        </section>

        <section className="mt-16 grid gap-4 md:grid-cols-3">
          <Feature
            icon={<Search className="size-5" />}
            title="Search at the press"
            body="Find any blank by title, brand, or substrate in seconds."
          />
          <Feature
            icon={<ImageIcon className="size-5" />}
            title="Photos & short clips"
            body="250 MB per recipe — plenty for a few pics and a short how-to video."
          />
          <Feature
            icon={<Smartphone className="size-5" />}
            title="Installable PWA"
            body="Add to home screen on phones and tablets. Multi-company ready."
          />
        </section>
      </main>
    </div>
  );
}

function Feature({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-5">
      <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-white/5 text-orange-300">
        {icon}
      </div>
      <h2 className="font-semibold text-white">{title}</h2>
      <p className="mt-1 text-sm text-zinc-400">{body}</p>
    </div>
  );
}
