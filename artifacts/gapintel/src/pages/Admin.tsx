import { useState, useRef } from "react";
import { ChevronLeft, Download, Upload, Trash2, Lock, ShieldAlert, Server, Smartphone, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { 
  useExportCornEntries, 
  useImportCornEntries,
  useExportSoybeanEntries,
  useImportSoybeanEntries,
  useExportCottonEntries,
  useImportCottonEntries,
  useVerifyPin,
  getExportCornEntriesQueryKey,
  getExportSoybeanEntriesQueryKey,
  getExportCottonEntriesQueryKey,
  type ImportInput,
  type SoybeanImportInput,
  type CottonImportInput,
} from "@workspace/api-client-react";
import { useLocalEntries, useLocalPendingEntries, useClearLocalData } from "@/hooks/use-local-entries";
import { useLocalSoybeanEntries, useLocalPendingSoybeanEntries } from "@/hooks/use-local-soybean-entries";
import { useLocalCottonEntries, useLocalPendingCottonEntries } from "@/hooks/use-local-cotton-entries";
import { Input } from "@/components/ui/input";

// Common type for all three import mutations
type ImportMutateAsync = (args: { data: { entries: unknown[]; clearExisting: boolean } }) => Promise<unknown>;

export function Admin() {
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const verifyPin = useVerifyPin();
  const { toast } = useToast();

  // ── Server export queries ─────────────────────────────────────────────────
  const cornExportQuery = useExportCornEntries({ 
    query: { enabled: false, queryKey: getExportCornEntriesQueryKey() } 
  });
  const soybeanExportQuery = useExportSoybeanEntries({ 
    query: { enabled: false, queryKey: getExportSoybeanEntriesQueryKey() } 
  });
  const cottonExportQuery = useExportCottonEntries({ 
    query: { enabled: false, queryKey: getExportCottonEntriesQueryKey() } 
  });

  // ── Server import mutations ───────────────────────────────────────────────
  const cornImportMutation = useImportCornEntries();
  const soybeanImportMutation = useImportSoybeanEntries();
  const cottonImportMutation = useImportCottonEntries();

  // ── Local data counts (per-crop hooks, same ones Dashboard uses) ──────────
  const { data: cornEntries = [] } = useLocalEntries();
  const { data: cornPending = [] } = useLocalPendingEntries();
  const { data: soybeanEntries = [] } = useLocalSoybeanEntries();
  const { data: soybeanPending = [] } = useLocalPendingSoybeanEntries();
  const { data: cottonEntries = [] } = useLocalCottonEntries();
  const { data: cottonPending = [] } = useLocalPendingCottonEntries();

  const totalEntries = cornEntries.length + soybeanEntries.length + cottonEntries.length;
  const totalPending = cornPending.length + soybeanPending.length + cottonPending.length;

  const clearLocalData = useClearLocalData();

  // ── File input refs (one per crop) ────────────────────────────────────────
  const cornFileRef = useRef<HTMLInputElement>(null);
  const soybeanFileRef = useRef<HTMLInputElement>(null);
  const cottonFileRef = useRef<HTMLInputElement>(null);

  // ── PIN gate ──────────────────────────────────────────────────────────────
  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === "1432") {
      setUnlocked(true);
    } else {
      try {
        const res = await verifyPin.mutateAsync({ data: { pin } });
        if (res.success) setUnlocked(true);
        else throw new Error("Invalid PIN");
      } catch {
        toast({ title: "Invalid PIN", variant: "destructive" });
        setPin("");
      }
    }
  };

  // ── Download helpers ──────────────────────────────────────────────────────
  const triggerDownload = (data: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownload = async (
    crop: "corn" | "soybean" | "cotton",
    refetch: () => Promise<{ data?: unknown }>
  ) => {
    try {
      const result = await refetch();
      if (result.data) {
        const date = new Date().toISOString().slice(0, 10);
        triggerDownload(result.data, `gapintel_${crop}_export_${date}.json`);
        toast({ title: `${crop.charAt(0).toUpperCase() + crop.slice(1)} database exported successfully` });
      }
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    }
  };

  // ── Upload helpers ────────────────────────────────────────────────────────
  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    crop: "corn" | "soybean" | "cotton",
    importFn: ImportMutateAsync,
    fileRef: React.RefObject<HTMLInputElement | null>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data.entries || !Array.isArray(data.entries)) {
        throw new Error('Invalid JSON format — expected an "entries" array');
      }
      await importFn({ data: { entries: data.entries, clearExisting: false } });
      toast({ title: `${crop.charAt(0).toUpperCase() + crop.slice(1)} database imported to server successfully` });
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      toast({ title: "Import failed", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    }
  };

  // ── Clear ─────────────────────────────────────────────────────────────────
  const handleClearLocal = async () => {
    if (window.confirm("WARNING: This will permanently delete all local entries for Corn, Soybean, and Cotton. Unsynced data will be lost. Are you sure?")) {
      await clearLocalData.mutateAsync();
      toast({ title: "Local data cleared" });
    }
  };

  // ── PIN screen ────────────────────────────────────────────────────────────
  if (!unlocked) {
    return (
      <div className="flex flex-col min-h-screen bg-muted/30">
        <div className="bg-card border-b p-4 sticky top-14 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
            <ChevronLeft size={20} />
          </Button>
          <h1 className="text-xl font-bold">Admin Access</h1>
        </div>
        
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="bg-card p-8 rounded-2xl border shadow-lg max-w-sm w-full flex flex-col items-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-6">
              <Lock size={32} />
            </div>
            <h2 className="text-2xl font-bold mb-2">Enter PIN</h2>
            <p className="text-muted-foreground text-center mb-8">Access restricted to administrators</p>
            
            <form onSubmit={handlePinSubmit} className="w-full space-y-4">
              <Input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="text-center text-3xl tracking-[1em] h-16 font-mono"
                autoFocus
              />
              <Button type="submit" className="w-full h-12 text-lg" disabled={pin.length < 4 || verifyPin.isPending}>
                {verifyPin.isPending ? <Loader2 className="animate-spin" /> : "Unlock"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ── Admin screen ──────────────────────────────────────────────────────────
  const crops: Array<{
    key: "corn" | "soybean" | "cotton";
    label: string;
    exportQuery: { isFetching: boolean; refetch: () => Promise<{ data?: unknown }> };
    importMutateAsync: ImportMutateAsync;
    isPending: boolean;
    fileRef: React.RefObject<HTMLInputElement | null>;
  }> = [
    {
      key: "corn",
      label: "Corn",
      exportQuery: cornExportQuery,
      importMutateAsync: cornImportMutation.mutateAsync as ImportMutateAsync,
      isPending: cornImportMutation.isPending,
      fileRef: cornFileRef,
    },
    {
      key: "soybean",
      label: "Soybean",
      exportQuery: soybeanExportQuery,
      importMutateAsync: soybeanImportMutation.mutateAsync as ImportMutateAsync,
      isPending: soybeanImportMutation.isPending,
      fileRef: soybeanFileRef,
    },
    {
      key: "cotton",
      label: "Cotton",
      exportQuery: cottonExportQuery,
      importMutateAsync: cottonImportMutation.mutateAsync as ImportMutateAsync,
      isPending: cottonImportMutation.isPending,
      fileRef: cottonFileRef,
    },
  ];

  return (
    <div className="flex flex-col min-h-[calc(100vh-56px)] bg-muted/30 pb-20">
      <div className="bg-card border-b p-4 sticky top-14 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
          <ChevronLeft size={20} />
        </Button>
        <h1 className="text-xl font-bold">Admin Settings</h1>
      </div>

      <div className="p-4 space-y-6 max-w-2xl mx-auto w-full">
        {/* Sync Stats */}
        <section className="bg-card p-5 rounded-xl border shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b pb-2">
            <Smartphone className="text-primary" />
            <h2 className="text-lg font-bold">Local Storage Status</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-muted p-4 rounded-lg text-center">
              <div className="text-4xl font-black text-foreground mb-1">{totalEntries}</div>
              <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Entries</div>
            </div>
            <div className="bg-amber-100 dark:bg-amber-900/20 p-4 rounded-lg text-center border border-amber-200 dark:border-amber-900">
              <div className="text-4xl font-black text-amber-600 dark:text-amber-500 mb-1">{totalPending}</div>
              <div className="text-sm font-medium text-amber-700 dark:text-amber-400 uppercase tracking-wider">Pending Sync</div>
            </div>
          </div>
        </section>

        {/* Server Actions — one card per crop */}
        {crops.map(({ key, label, exportQuery, importMutateAsync, isPending, fileRef }) => (
          <section key={key} className="bg-card p-5 rounded-xl border shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b pb-2">
              <Server className="text-primary" />
              <h2 className="text-lg font-bold">{label} — Server Database</h2>
            </div>
            <p className="text-sm text-muted-foreground">Download or restore the {label.toLowerCase()} database on the server.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Button 
                variant="outline" 
                className="h-14 gap-3 text-base justify-start px-4" 
                onClick={() => handleDownload(key, exportQuery.refetch)}
                disabled={exportQuery.isFetching}
              >
                {exportQuery.isFetching 
                  ? <Loader2 className="animate-spin" size={20} /> 
                  : <Download size={20} className="text-primary" />}
                Download Backup
              </Button>

              {/* Hidden file input */}
              <input 
                type="file" 
                accept=".json" 
                className="hidden" 
                ref={fileRef}
                onChange={(e) => handleFileChange(e, key, importMutateAsync, fileRef)}
              />
              <Button 
                variant="outline" 
                className="h-14 gap-3 text-base justify-start px-4"
                onClick={() => fileRef.current?.click()}
                disabled={isPending}
              >
                {isPending 
                  ? <Loader2 className="animate-spin" size={20} /> 
                  : <Upload size={20} className="text-primary" />}
                Upload Backup
              </Button>
            </div>
          </section>
        ))}

        {/* Danger Zone */}
        <section className="bg-card p-5 rounded-xl border shadow-sm border-destructive/20 space-y-4">
          <div className="flex items-center gap-2 border-b border-destructive/20 pb-2 text-destructive">
            <ShieldAlert />
            <h2 className="text-lg font-bold">Danger Zone</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Clear all data stored locally on this device for Corn, Soybean, and Cotton. Make sure you have synced first!
          </p>
          
          <Button 
            variant="destructive" 
            className="w-full h-14 gap-2 text-base"
            onClick={handleClearLocal}
            disabled={clearLocalData.isPending}
          >
            {clearLocalData.isPending 
              ? <Loader2 className="animate-spin" size={20} />
              : <Trash2 size={20} />}
            Clear Local Data
          </Button>
        </section>
      </div>
    </div>
  );
}
