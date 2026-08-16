import { useState, useRef } from "react";
import { Link } from "wouter";
import { ChevronLeft, Download, Upload, Trash2, Lock, ShieldAlert, Server, Smartphone, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { 
  useExportCornEntries, 
  useImportCornEntries,
  useVerifyPin,
  getExportCornEntriesQueryKey
} from "@workspace/api-client-react";
import { 
  useLocalEntries, 
  useLocalPendingEntries,
  useClearLocalData,
  useImportLocalData
} from "@/hooks/use-local-entries";
import { Input } from "@/components/ui/input";

export function Admin() {
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const verifyPin = useVerifyPin();
  const importMutation = useImportCornEntries();
  const exportQuery = useExportCornEntries({ 
    query: { 
      enabled: false,
      queryKey: getExportCornEntriesQueryKey()
    } 
  });
  
  const { data: localEntries = [] } = useLocalEntries();
  const { data: pendingEntries = [] } = useLocalPendingEntries();
  const clearLocalData = useClearLocalData();
  const { toast } = useToast();
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === "1432") {
      setUnlocked(true);
    } else {
      try {
        const res = await verifyPin.mutateAsync({ data: { pin } });
        if (res.success) setUnlocked(true);
        else throw new Error("Invalid PIN");
      } catch (err) {
        toast({ title: "Invalid PIN", variant: "destructive" });
        setPin("");
      }
    }
  };

  const handleDownload = async () => {
    try {
      const result = await exportQuery.refetch();
      if (result.data) {
        const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `gapintel_export_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast({ title: "Database exported successfully" });
      }
    } catch (err) {
      toast({ title: "Export failed", variant: "destructive" });
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data.entries || !Array.isArray(data.entries)) {
        throw new Error("Invalid JSON format");
      }
      
      await importMutation.mutateAsync({ 
        data: { entries: data.entries, clearExisting: false } 
      });
      
      toast({ title: "Database imported to server successfully" });
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      toast({ title: "Import failed", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    }
  };

  const handleClearLocal = async () => {
    if (window.confirm("WARNING: This will permanently delete all local entries. Unsynced data will be lost. Are you sure?")) {
      await clearLocalData.mutateAsync();
      toast({ title: "Local data cleared" });
    }
  };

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
              <div className="text-4xl font-black text-foreground mb-1">{localEntries.length}</div>
              <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Entries</div>
            </div>
            <div className="bg-amber-100 dark:bg-amber-900/20 p-4 rounded-lg text-center border border-amber-200 dark:border-amber-900">
              <div className="text-4xl font-black text-amber-600 dark:text-amber-500 mb-1">{pendingEntries.length}</div>
              <div className="text-sm font-medium text-amber-700 dark:text-amber-400 uppercase tracking-wider">Pending Sync</div>
            </div>
          </div>
        </section>

        {/* Server Actions */}
        <section className="bg-card p-5 rounded-xl border shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b pb-2">
            <Server className="text-primary" />
            <h2 className="text-lg font-bold">Server Database</h2>
          </div>
          <p className="text-sm text-muted-foreground">Manage the central server database.</p>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Button 
              variant="outline" 
              className="h-14 gap-3 text-base justify-start px-4" 
              onClick={handleDownload}
              disabled={exportQuery.isFetching}
            >
              {exportQuery.isFetching ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} className="text-primary" />}
              Download Backup
            </Button>
            
            <input 
              type="file" 
              accept=".json" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
            />
            <Button 
              variant="outline" 
              className="h-14 gap-3 text-base justify-start px-4"
              onClick={handleUploadClick}
              disabled={importMutation.isPending}
            >
              {importMutation.isPending ? <Loader2 className="animate-spin" size={20} /> : <Upload size={20} className="text-primary" />}
              Upload Backup
            </Button>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="bg-card p-5 rounded-xl border shadow-sm border-destructive/20 space-y-4">
          <div className="flex items-center gap-2 border-b border-destructive/20 pb-2 text-destructive">
            <ShieldAlert />
            <h2 className="text-lg font-bold">Danger Zone</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Clear all data stored locally on this device. Make sure you have synced first!
          </p>
          
          <Button 
            variant="destructive" 
            className="w-full h-14 gap-2 text-base"
            onClick={handleClearLocal}
          >
            <Trash2 size={20} />
            Clear Local Data
          </Button>
        </section>
      </div>
    </div>
  );
}
