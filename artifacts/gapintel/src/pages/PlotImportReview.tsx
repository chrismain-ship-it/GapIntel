import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { 
  AlertTriangle, 
  Check, 
  ChevronLeft, 
  FileUp, 
  Plus, 
  Trash2, 
  Upload, 
  X,
  FileSpreadsheet
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useLocalLocation } from "@/hooks/use-local-locations";
import { useSaveImportedCornEntries } from "@/hooks/use-local-entries";
import { useSaveImportedSoybeanEntries } from "@/hooks/use-local-soybean-entries";
import { useToast } from "@/hooks/use-toast";
import { useSyncStatus } from "@/providers/SyncProvider";
import {
  ACCEPTED_PLOT_EXTENSIONS,
  confidenceLabel,
  dedupePlotRows,
  extractPlotFile,
  parsedRm,
  type PlotReviewRow,
} from "@/lib/plotImport";
import type { CornEntryLocal, SoybeanEntryLocal } from "@/lib/db";

function newRow(): PlotReviewRow {
  return { id: crypto.randomUUID(), name: "", traits: "", rmText: "", confidence: 1, sourceRows: [] };
}

const ConfidenceBadge = ({ confidence }: { confidence: number }) => {
  const needsReview = confidence < 0.8;
  if (needsReview) {
    return (
      <Badge variant="outline" className="h-6 gap-1 border-amber-300 bg-amber-50 px-2 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
        <AlertTriangle size={11} strokeWidth={2.5} />
        {confidenceLabel(confidence)}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="h-6 gap-1 border-emerald-200 bg-emerald-50 px-2 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400">
      <Check size={11} strokeWidth={2.5} />
      {confidenceLabel(confidence)}
    </Badge>
  );
};

export function PlotImportReview() {
  const params = useParams<{ crop: string; id: string }>();
  const crop = params.crop === "soybean" ? "soybean" : "corn";
  const cropLabel = crop === "corn" ? "corn" : "soybean";
  const [, setRoute] = useLocation();
  const { toast } = useToast();
  const { syncNow } = useSyncStatus();
  const { data: location } = useLocalLocation(params.id);
  const saveCorn = useSaveImportedCornEntries();
  const saveSoybean = useSaveImportedSoybeanEntries();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<PlotReviewRow[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const lowConfidenceCount = useMemo(() => rows.filter((row) => row.confidence < 0.8).length, [rows]);
  
  const updateRow = (id: string, field: "name" | "traits" | "rmText", value: string) => {
    setRows((current) => current.map((row) => row.id === id ? { ...row, [field]: value, confidence: 1 } : row));
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setIsExtracting(true);
    setFileName(file.name);
    try {
      setRows(await extractPlotFile(file, crop, location));
      toast({ title: "File extracted", description: "Review every row before importing." });
    } catch (error) {
      toast({
        title: "Could not extract this file",
        description: error instanceof Error ? error.message : "Try a different file.",
        variant: "destructive",
      });
      setRows([]);
    } finally {
      setIsExtracting(false);
    }
  };

  const removeRow = (id: string) => setRows((current) => current.filter((row) => row.id !== id));

  const handleConfirm = async () => {
    const validRows = rows.filter((row) => row.name.trim());
    if (!validRows.length) {
      toast({ title: "Add at least one product", description: "Product names are required.", variant: "destructive" });
      return;
    }
    const finalRows = dedupePlotRows(validRows);
    const now = new Date().toISOString();
    const sourceImportLocalId =
      finalRows.flatMap((row) => row.sourceRows)[0]?.sourceImportLocalId ??
      crypto.randomUUID();
    setIsSaving(true);
    try {
      const cornEntries: CornEntryLocal[] = [];
      const soybeanEntries: SoybeanEntryLocal[] = [];
      for (const row of finalRows) {
        const common = {
          localId: crypto.randomUUID(),
          crop,
          traits: row.traits.trim() || null,
          sourceImportLocalId,
          sourceFileName: fileName || null,
          importConfidence: row.confidence,
          sourceRows: row.sourceRows,
          location: location?.locationName || null,
          latitude: location?.latitude ?? null,
          longitude: location?.longitude ?? null,
          city: null,
          state: location?.state ?? null,
          soilTexture: null,
          locationLocalId: params.id,
          syncStatus: "pending" as const,
          serverId: null,
          createdAt: now,
          updatedAt: now,
        };
        if (crop === "corn") {
          const entry: CornEntryLocal = {
            ...common,
            hybridName: row.name.trim(),
            rm: parsedRm(row.rmText),
            supplier: location?.brandSupplierName ?? null,
            photoPaths: [],
            notes: `Imported from ${fileName || "plot file"}.`,
          };
          cornEntries.push(entry);
        } else {
          const entry: SoybeanEntryLocal = {
            ...common,
            varietyName: row.name.trim(),
            maturity: parsedRm(row.rmText),
            supplier: location?.brandSupplierName ?? null,
            photoPaths: [],
            notes: `Imported from ${fileName || "plot file"}.`,
          };
          soybeanEntries.push(entry);
        }
      }
      if (cornEntries.length) await saveCorn.mutateAsync(cornEntries);
      if (soybeanEntries.length) await saveSoybean.mutateAsync(soybeanEntries);
      void syncNow();
      toast({
        title: `${finalRows.length} ${cropLabel} ${finalRows.length === 1 ? "product" : "products"} imported`,
        description: rows.length !== finalRows.length ? "Duplicate products were grouped and their plot rows retained." : "Products saved on this device and queued to sync.",
      });
      setRoute(`/locations/${crop}/${params.id}`);
    } catch {
      toast({ title: "Import could not be saved", description: "Your reviewed rows are still on screen.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-96px)] bg-muted/20 pb-28 md:pb-32">
      <header className="sticky top-24 z-40 border-b bg-card/95 px-4 py-4 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <Link href={`/locations/${crop}/${params.id}`}>
            <Button variant="outline" size="icon" className="h-9 w-9 shrink-0 rounded-full shadow-sm" aria-label="Back to location">
              <ChevronLeft size={18} />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Import Review</p>
              <span className="h-1 w-1 rounded-full bg-primary/30"></span>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">{cropLabel}</p>
            </div>
            <h1 className="mt-0.5 text-xl font-black tracking-tight">Review Products</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <section className="relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-all sm:p-6">
          <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold tracking-tight">Data Source</h2>
              <p className="text-sm text-muted-foreground">
                Upload a file, then correct the extracted names before saving.
              </p>
              {fileName && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-md border bg-background/50 px-2.5 py-1.5 text-xs font-medium text-foreground shadow-sm">
                  <FileUp size={14} className="text-primary" />
                  <span className="max-w-[200px] truncate sm:max-w-[300px]">{fileName}</span>
                </div>
              )}
            </div>
            
            <div className="shrink-0">
              <input
                ref={fileInput}
                type="file"
                className="hidden"
                accept={ACCEPTED_PLOT_EXTENSIONS.join(",")}
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
              <Button type="button" size="lg" className="w-full gap-2 shadow-sm sm:w-auto" onClick={() => fileInput.current?.click()} disabled={isExtracting}>
                <Upload size={18} />
                {isExtracting ? "Extracting..." : fileName ? "Replace file" : "Choose file"}
              </Button>
            </div>
          </div>
          
          <p className="relative z-10 mt-5 text-xs text-muted-foreground/80">
            Accepts PDF, XLSX, XLS, CSV, JPG, JPEG, PNG{ACCEPTED_PLOT_EXTENSIONS.includes(".heic") ? ", or HEIC" : ""}. Images and hard-to-read files are marked for review.
          </p>

          <div className={`pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full blur-[64px] opacity-[0.08] dark:opacity-[0.12] ${crop === 'corn' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
        </section>

        {lowConfidenceCount > 0 && (
          <Alert className="border-amber-200 bg-amber-50 text-amber-900 shadow-sm dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle size={18} className="text-amber-600 dark:text-amber-500" />
            <AlertTitle className="font-bold">{lowConfidenceCount} row{lowConfidenceCount === 1 ? "" : "s"} need attention</AlertTitle>
            <AlertDescription className="text-amber-800/90 dark:text-amber-300/90">
              Check the highlighted fields. Nothing is saved until you import this reviewed list.
            </AlertDescription>
          </Alert>
        )}

        {rows.length === 0 && !isExtracting && (
          <section className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed bg-card/40 p-10 text-center shadow-sm">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-muted/50">
              <FileSpreadsheet className="text-muted-foreground" size={32} />
            </div>
            <h2 className="text-xl font-bold tracking-tight">No file selected</h2>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              Choose a plot list to start a review.
            </p>
          </section>
        )}

        {rows.length === 0 && isExtracting && (
          <section className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border bg-card/40 p-10 text-center shadow-sm">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-r-transparent" />
            </div>
            <h2 className="animate-pulse text-xl font-bold tracking-tight">Extracting rows...</h2>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              This might take a few seconds depending on the file size.
            </p>
          </section>
        )}

        {rows.length > 0 && (
          <section className="mb-8 flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex flex-col justify-between gap-4 border-b bg-muted/20 p-4 sm:flex-row sm:items-center sm:p-5">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{rows.length} extracted product{rows.length === 1 ? "" : "s"}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Matching names, traits, and RM values are grouped on import.</p>
              </div>
              <Button variant="outline" size="sm" className="gap-2 bg-background shadow-sm" onClick={() => setRows((current) => [...current, newRow()])}>
                <Plus size={16} /> Add row
              </Button>
            </div>

            <div className="divide-y">
              <div className="hidden items-center gap-4 bg-muted/30 px-5 py-3 text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground md:grid md:grid-cols-[120px_minmax(0,1.2fr)_minmax(0,1fr)_100px_48px]">
                <div>Confidence</div>
                <div>Product Name <span className="text-destructive">*</span></div>
                <div>Traits</div>
                <div>RM / Maturity</div>
                <div className="text-center">Drop</div>
              </div>
              
              {rows.map((row, index) => {
                const needsReview = row.confidence < 0.8;
                return (
                  <div key={row.id} className={`group relative grid gap-x-4 gap-y-3 p-4 transition-colors md:grid-cols-[120px_minmax(0,1.2fr)_minmax(0,1fr)_100px_48px] md:items-start md:px-5 md:py-4 ${needsReview ? "bg-amber-500/[0.03] hover:bg-amber-500/[0.05]" : "hover:bg-muted/30"}`}>
                    
                    {needsReview && <div className="absolute bottom-0 left-0 top-0 w-1 bg-amber-400 dark:bg-amber-500" />}

                    <div className="flex items-center justify-between md:block md:pt-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground md:hidden">Row {index + 1}</div>
                      <ConfidenceBadge confidence={row.confidence} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`name-${row.id}`} className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground md:hidden">
                        Product Name <span className="text-destructive">*</span>
                      </Label>
                      <Input 
                        id={`name-${row.id}`} 
                        value={row.name} 
                        onChange={(event) => updateRow(row.id, "name", event.target.value)} 
                        placeholder={crop === "corn" ? "e.g. DKC65-95" : "e.g. AG28X9"}
                        className={`h-9 bg-background transition-colors ${needsReview && !row.name.trim() ? 'border-amber-400/50 bg-amber-50 focus-visible:ring-amber-400 dark:border-amber-900/50 dark:bg-amber-950/50 dark:focus-visible:ring-amber-800' : ''}`}
                      />
                      {row.sourceRows.length > 0 && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary/40" />
                          Source: {row.sourceRows.map((source) => {
                            const position = source.plot || source.row || source.rowNumber;
                            return source.sheet ? `${source.sheet}: ${position}` : position;
                          }).join(", ")}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`traits-${row.id}`} className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground md:hidden">
                        Traits
                      </Label>
                      <Input 
                        id={`traits-${row.id}`} 
                        value={row.traits} 
                        onChange={(event) => updateRow(row.id, "traits", event.target.value)} 
                        placeholder="e.g. RR, VT2P"
                        className="h-9 bg-background"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`rm-${row.id}`} className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground md:hidden">
                        RM
                      </Label>
                      <Input 
                        id={`rm-${row.id}`} 
                        value={row.rmText} 
                        onChange={(event) => updateRow(row.id, "rmText", event.target.value)} 
                        placeholder="e.g. 105"
                        className="h-9 bg-background"
                      />
                    </div>

                    <div className="flex justify-end pt-2 md:justify-center md:pt-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-muted-foreground transition-opacity hover:bg-destructive/10 hover:text-destructive md:opacity-0 md:group-hover:opacity-100" 
                        onClick={() => removeRow(row.id)} 
                        aria-label={`Delete row ${index + 1}`}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {rows.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t bg-card/95 px-4 py-4 shadow-[0_-4px_24px_rgba(0,0,0,0.05)] backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
            <div className="hidden items-center gap-3 sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-muted-foreground/20 bg-muted/50">
                <FileSpreadsheet size={16} className="text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight">{rows.length} {rows.length === 1 ? 'product' : 'products'} total</p>
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {lowConfidenceCount > 0 ? (
                     <span className="text-amber-600 dark:text-amber-500">{lowConfidenceCount} flagged for review</span>
                  ) : (
                     "All products clear to save"
                  )}
                </p>
              </div>
            </div>
            
            <div className="ml-auto flex w-full items-center gap-3 sm:w-auto">
              <Button variant="outline" className="flex-1 shadow-sm sm:flex-none" onClick={() => setRoute(`/locations/${crop}/${params.id}`)} disabled={isSaving}>
                Cancel
              </Button>
              <Button 
                onClick={() => void handleConfirm()} 
                disabled={isSaving || isExtracting || rows.length === 0} 
                className="min-w-[200px] flex-1 gap-2 shadow-sm sm:flex-none"
              >
                {isSaving ? (
                  <>Saving...</>
                ) : (
                  <>
                    <Check size={18} /> 
                    Import {rows.length} {rows.length === 1 ? 'Product' : 'Products'}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
