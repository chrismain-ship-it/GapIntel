import { Link } from "wouter";
import { useTheme } from "@/hooks/use-theme";
import { Moon, Sun, Settings } from "lucide-react";
import logoUrl from "@assets/ChatGPT_Image_Aug_15,_2026,_08_52_46_PM_1786849225034.png";

export function Navbar() {
  const { theme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-card">
      <div className="container mx-auto flex h-14 items-center px-4 justify-between">
        <Link href="/" className="flex items-center gap-2">
          <img src={logoUrl} alt="GapIntel Logo" className="h-8 w-auto object-contain" />
          <span className="font-bold text-lg text-primary tracking-tight">GapIntel</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-2 rounded-full hover:bg-muted transition-colors text-foreground"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <Link href="/admin" className="p-2 rounded-full hover:bg-muted transition-colors text-foreground">
            <Settings size={20} />
          </Link>
        </div>
      </div>
    </header>
  );
}
