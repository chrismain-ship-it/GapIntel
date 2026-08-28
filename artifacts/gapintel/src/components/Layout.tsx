import { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { SyncStatusBar } from "./SyncStatusBar";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar />
      <SyncStatusBar />
      <main className="flex-1 w-full mx-auto max-w-5xl relative">
        {children}
      </main>
    </div>
  );
}
