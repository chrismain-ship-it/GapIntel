import { Link } from "wouter";
import { Home, Settings } from "lucide-react";
import logoUrl from "@assets/GapIntel_1787870306573.png";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-card">
      <div className="container mx-auto flex h-24 items-center px-4 relative">
        <div className="flex items-center">
          <Link
            href="/"
            aria-label="Home"
            title="Home"
            className="p-2 rounded-full hover:bg-muted transition-colors text-foreground"
          >
            <Home size={20} />
          </Link>
        </div>
        <div className="absolute left-1/2 -translate-x-1/2">
          <Link href="/">
            <img src={logoUrl} alt="GapIntel Logo" className="h-20 w-auto object-contain" />
          </Link>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <Link href="/admin" className="p-2 rounded-full hover:bg-muted transition-colors text-foreground">
            <Settings size={20} />
          </Link>
        </div>
      </div>
    </header>
  );
}
