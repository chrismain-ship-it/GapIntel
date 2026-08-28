import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { ArrowRight, ChevronLeft, MapPinned } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LocationCapture, type LocationData } from "@/components/LocationCapture";
import { useSaveLocalLocation, type LocationCrop } from "@/hooks/use-local-locations";
import { useToast } from "@/hooks/use-toast";
import cornIcon from "@assets/Corn_1787870391481.png";
import soybeanIcon from "@assets/Soybean_1787870391484.png";
import { useSyncStatus } from "@/providers/SyncProvider";

export function NewLocation() {
  const params = useParams<{ crop: string }>();
  const crop: LocationCrop = params.crop === "soybean" ? "soybean" : "corn";
  const cropLabel = crop === "corn" ? "Corn" : "Soybean";
  const icon = crop === "corn" ? cornIcon : soybeanIcon;
  const [, setRoute] = useLocation();
  const { toast } = useToast();
  const saveLocation = useSaveLocalLocation();
  const { syncNow } = useSyncStatus();
  const [brand, setBrand] = useState("");
  const [observer, setObserver] = useState("");
  const [county, setCounty] = useState("");
  const [observationDate, setObservationDate] = useState("");
  const [notes, setNotes] = useState("");
  const [locationData, setLocationData] = useState<Partial<LocationData>>({
    location: "",
    latitude: null,
    longitude: null,
    city: "",
    state: "",
    gpsAccuracyM: null,
  });

  const handleContinue = async () => {
    const name = locationData.location?.trim() ?? "";
    if (!brand.trim() || !name || locationData.latitude == null || locationData.longitude == null) {
      toast({
        title: "Complete the required fields",
        description: "Brand, location name, latitude, and longitude are required.",
        variant: "destructive",
      });
      return;
    }

    const now = new Date().toISOString();
    const localId = crypto.randomUUID();
    await saveLocation.mutateAsync({
      localId,
      crop,
      brandSupplierName: brand.trim(),
      locationName: name,
      latitude: locationData.latitude,
      longitude: locationData.longitude,
      gpsAccuracyM: locationData.gpsAccuracyM ?? null,
      observationDate: observationDate || null,
      observer: observer.trim() || null,
      county: county.trim() || null,
      state: locationData.state?.trim() || null,
      locationNotes: notes.trim() || null,
      syncStatus: "pending",
      serverId: null,
      createdAt: now,
      updatedAt: now,
    });
    void syncNow();
    toast({ title: "Location saved", description: "It will sync automatically when a connection is available." });
    setRoute(`/locations/${crop}/${localId}`);
  };

  return (
    <div className="min-h-[calc(100vh-96px)] bg-muted/30 pb-28">
      <header className="sticky top-24 z-40 border-b bg-card/95 px-4 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" size="icon" onClick={() => history.back()}>
              <ChevronLeft size={21} />
            </Button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Step 1 of 2</p>
              <h1 className="text-xl font-black tracking-tight">New {cropLabel} location</h1>
            </div>
          </div>
          <img src={icon} alt="" className="h-11 w-11 object-contain" />
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-5">
        <section className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3 border-b pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <MapPinned size={21} />
            </div>
            <div>
              <h2 className="font-bold">Location information</h2>
              <p className="text-xs text-muted-foreground">Required fields are marked below.</p>
            </div>
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="crop">Crop</Label>
              <div id="crop" className="flex h-12 items-center gap-3 rounded-xl border bg-muted/50 px-3 font-semibold">
                <img src={icon} alt="" className="h-7 w-7 object-contain" />
                {cropLabel}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="brand">Brand / Supplier Name *</Label>
              <Input
                id="brand"
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
                placeholder="e.g. Corn States, GDM"
                className="h-12 text-base"
              />
            </div>

            <LocationCapture
              value={locationData}
              onChange={(next) => setLocationData((current) => ({ ...current, ...next }))}
            />
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="mb-4 font-bold">Observation details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="date">Observation Date</Label>
              <Input
                id="date"
                type="date"
                value={observationDate}
                onChange={(event) => setObservationDate(event.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="observer">Observer Name</Label>
              <Input
                id="observer"
                value={observer}
                onChange={(event) => setObserver(event.target.value)}
                placeholder="Optional"
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="county">County</Label>
              <Input
                id="county"
                value={county}
                onChange={(event) => setCounty(event.target.value)}
                placeholder="Optional"
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="state">State</Label>
              <Input
                id="state"
                value={locationData.state || ""}
                onChange={(event) => setLocationData((current) => ({ ...current, state: event.target.value }))}
                placeholder="Auto-populated or enter manually"
                className="h-11"
              />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <Label htmlFor="notes">Location Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Access notes, field conditions, plot context…"
              className="min-h-28"
            />
          </div>
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t bg-card/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl justify-end">
          <Button
            onClick={handleContinue}
            disabled={saveLocation.isPending}
            className="h-12 w-full gap-2 text-base sm:w-auto sm:px-8"
          >
            {saveLocation.isPending ? "Saving…" : "Save & continue"}
            <ArrowRight size={19} />
          </Button>
        </div>
      </div>
    </div>
  );
}