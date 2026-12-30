import { Sidebar } from "@/components/Sidebar";
import { SiteFooter } from "@/components/SiteFooter";
import { OfflineProvider } from "@/components/OfflineProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <OfflineProvider>
      <div className="min-h-screen">
        <Sidebar />
        <div className="flex min-h-screen flex-col bg-background pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] md:ml-64 md:pb-0">
          <main className="flex-1 px-4 pt-20 md:px-12 md:py-12">{children}</main>
          <SiteFooter />
        </div>
      </div>
    </OfflineProvider>
  );
}
