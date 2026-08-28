import { useMemo } from "react";
import { Link, useParams } from "wouter";
import { ChevronLeft, ChevronRight, FileUp, MapPin, Plus, Upload, WifiOff } from "lucide-react";
import { useListCornEntries, useListSoybeanEntries } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useLocalLocation, type LocationCrop } from "@/hooks/use-local-locations";
import { useLocalEntries } from "@/hooks/use-local-entries";
import { useLocalSoybeanEntries } from "@/hooks/use-local-soybean-entries";
import { usePendingSyncDeletions } from "@/hooks/use-sync-deletions";
import cornIcon from "@assets/Corn_1787870391481.png";
import soybeanIcon from "@assets/Soybean_1787870391484.png";
import { compareProductOrder, getProductCompletion } from "@/lib/productCompletion";

export function LocationDetail() {
  const params = useParams<{ crop: string; id: string }>();
  const crop: LocationCrop = params.crop === "soybean" ? "soybean" : "corn";
  const isLegacy = params.id.startsWith("legacy-");
  const legacyName = isLegacy ? decodeURIComponent(params.id.replace(/^legacy-/, "")) : "";
  const { data: location, isLoading: locationLoading } = useLocalLocation(isLegacy ? undefined : params.id);
  const { data: cornServer = [], isLoading: cornLoading } = useListCornEntries();
  const { data: soybeanServer = [], isLoading: soybeanLoading } = useListSoybeanEntries();
  const { data: cornLocal = [] } = useLocalEntries();
  const { data: soybeanLocal = [] } = useLocalSoybeanEntries();
  const pendingDeletions = usePendingSyncDeletions();

  const cropLabel = crop === "corn" ? "Corn" : "Soybean";
  const icon = crop === "corn" ? cornIcon : soybeanIcon;
  const locationName = location?.locationName || legacyName || "Location";
  const brand = location?.brandSupplierName || "";
  const serverEntries: Record<string, any>[] = (crop === "corn" ? cornServer : soybeanServer)
    .filter((entry) => !pendingDeletions.has(`${crop}:${entry.localId}`));
  const localEntries: Record<string, any>[] = crop === "corn" ? cornLocal : soybeanLocal;
  const isLoading =
    locationLoading ||
    (localEntries.length === 0 && (crop === "corn" ? cornLoading : soybeanLoading));

  const products = useMemo(() => {
    const localIds = new Set(localEntries.map((entry) => entry.localId).filter(Boolean));
    return [
      ...localEntries,
      ...serverEntries.filter((entry) => !localIds.has(entry.localId)),
    ].filter((entry) => {
      if (entry.locationLocalId) return entry.locationLocalId === params.id;
      return String(entry.location || "").trim().toLowerCase() === locationName.trim().toLowerCase();
    }).sort(compareProductOrder);
  }, [localEntries, locationName, params.id, serverEntries]);

  const newProductHref =
    crop === "corn"
      ? `/corn/new?location=${encodeURIComponent(locationName)}&locationLocalId=${encodeURIComponent(params.id)}`
      : `/soybeans/new?location=${encodeURIComponent(locationName)}&locationLocalId=${encodeURIComponent(params.id)}`;

  return (
    <div className="min-h-[calc(100vh-96px)] bg-muted/30 pb-28">
      <header className="sticky top-24 z-40 border-b bg-card/95 px-4 py-4 backdrop-blur">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-start gap-3">
            <Link href={`/locations/${crop}`}>
              <Button variant="ghost" size="icon" aria-label={`Back to ${cropLabel} locations`}>
                <ChevronLeft size={21} />
              </Button>
            </Link>
            <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <MapPin className="shrink-0 text-primary" size={18} />
                  <h1 className="truncate text-2xl font-black tracking-tight">{locationName}</h1>
                </div>
                <p className="mt-1 pl-6 text-sm text-muted-foreground">
                  {brand || `${cropLabel} field location`}
                </p>
              </div>
              <img src={icon} alt="" className="h-11 w-11 shrink-0 object-contain" />
            </div>
          </div>
          {location && location.latitude != null && location.longitude != null && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 pl-12 text-xs text-muted-foreground">
              <span>
                {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
              </span>
              {location.observationDate && <span>Observed {new Date(location.observationDate).toLocaleDateString()}</span>}
              <span className="flex items-center gap-1">
                <WifiOff size={13} />
                {location.syncStatus === "synced" ? "Synced" : "Saved on this device"}
              </span>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Step 2 of 2</p>
            <h2 className="text-xl font-black">Products at this location</h2>
          </div>
          <div className="hidden gap-2 sm:flex">
            <Link href={`/locations/${crop}/${params.id}/import`}>
              <Button variant="outline" className="gap-2">
                <Upload size={18} />
                Import list
              </Button>
            </Link>
            <Link href={newProductHref}>
              <Button className="gap-2">
                <Plus size={18} />
                Add manually
              </Button>
            </Link>
          </div>
        </div>
        {products.length > 0 && (
          <Link href={`/locations/${crop}/${params.id}/import`}>
            <Button variant="outline" className="mb-4 h-11 w-full gap-2 sm:hidden">
              <Upload size={18} />
              Import another list
            </Button>
          </Link>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((item) => (
              <div key={item} className="h-24 animate-pulse rounded-2xl border bg-card" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <section className="rounded-2xl border bg-card p-6 text-center shadow-sm">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10">
              <img src={icon} alt="" className="h-14 w-14 object-contain" />
            </div>
            <h3 className="mt-5 text-xl font-bold">No products added yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Import a PDF, spreadsheet, CSV, or plot photo and review the extracted list before saving it.
            </p>
            <div className="mx-auto mt-6 grid max-w-md gap-3 sm:grid-cols-2">
              <Link href={`/locations/${crop}/${params.id}/import`}>
                <Button variant="outline" className="h-12 w-full gap-2">
                  <FileUp size={19} />
                  Import products
                </Button>
              </Link>
              <Link href={newProductHref}>
                <Button className="h-12 w-full gap-2">
                  <Plus size={19} />
                  Add manually
                </Button>
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-3">
            {products.map((product) => {
              const name = crop === "corn" ? product.hybridName : product.varietyName;
              const rm = crop === "corn" ? product.rm : product.maturity;
              const detailHref = crop === "corn" ? `/corn/${product.localId}` : `/soybeans/${product.localId}`;
              const completion = getProductCompletion(product, crop);
              const completionLabel =
                completion.status === "complete"
                  ? "Complete"
                  : completion.status === "in_progress"
                    ? `${completion.completed}/${completion.total} rated`
                    : "Not started";
              return (
                <Link key={product.localId} href={detailHref}>
                  <article className="group flex items-center justify-between gap-4 rounded-2xl border bg-card p-4 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-bold">{name}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        {rm != null && <span className="rounded-md bg-muted px-2 py-0.5 font-semibold">RM {rm}</span>}
                        {product.traits && <span>{product.traits}</span>}
                        {product.sourceRows?.length > 0 && (
                          <span>{product.sourceRows.length} source plot row{product.sourceRows.length === 1 ? "" : "s"}</span>
                        )}
                        {product.importConfidence != null && product.importConfidence < 0.8 && (
                          <span className="font-semibold text-amber-700">Review suggested</span>
                        )}
                        <span className={completion.status === "complete" ? "font-semibold text-emerald-700" : completion.status === "in_progress" ? "font-semibold text-primary" : ""}>
                          {completionLabel}
                        </span>
                        <span className={product.syncStatus === "pending" ? "text-amber-700" : "text-emerald-700"}>
                          {product.syncStatus === "pending" ? "Pending" : "Synced"}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" size={20} />
                  </article>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <Link href={newProductHref}>
        <Button
          size="icon"
          aria-label={`Add ${cropLabel} product`}
          className="fixed bottom-6 right-6 z-50 h-16 w-16 rounded-full shadow-xl shadow-primary/25 sm:hidden"
        >
          <Plus size={28} />
        </Button>
      </Link>
    </div>
  );
}