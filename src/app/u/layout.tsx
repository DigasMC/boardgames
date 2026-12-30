import Image from "next/image";
import Link from "next/link";
import { OfflineProvider } from "@/components/OfflineProvider";
import { Sidebar } from "@/components/Sidebar";
import { SiteFooter } from "@/components/SiteFooter";
import { createClient } from "@/lib/supabase/server";

export default async function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    return (
      <OfflineProvider>
        <div className="min-h-screen">
          <Sidebar />
          <div className="flex min-h-screen flex-col bg-background pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] md:ml-64 md:pb-0">
            <main className="flex-1 px-4 pt-20 md:px-12 md:py-12">
              {children}
            </main>
            <SiteFooter />
          </div>
        </div>
      </OfflineProvider>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-surface">
      <header className="border-b border-outline-variant/10 bg-background/95 shadow-sm">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-12">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-[family-name:var(--font-brand)] text-xl tracking-tight text-primary sm:gap-2.5 sm:text-2xl"
          >
            <Image
              src="/tablist.png"
              alt=""
              width={48}
              height={48}
              className="aspect-square size-11 shrink-0 object-contain sm:size-12"
              priority
            />
            Tablist
          </Link>
          <Link
            href="/login"
            className="rounded-lg px-4 py-2 text-sm font-semibold text-on-surface transition-colors hover:text-primary"
          >
            Sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-12">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
