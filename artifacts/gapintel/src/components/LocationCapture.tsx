import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import locationIcon from "@assets/Location_1787870391482.png";

export interface LocationData {
  location?: string;
  latitude: number | null;
  longitude: number | null;
  city?: string;
  state?: string;
  soilTexture?: string;
  gpsAccuracyM?: number | null;
}

interface LocationCaptureProps {
  value: Partial<LocationData>;
  onChange: (data: Partial<LocationData>) => void;
}

type GpsStatus = "idle" | "locating" | "geocoding" | "soil" | "done" | "error";

export function LocationCapture({ value, onChange }: LocationCaptureProps) {
  const [status, setStatus] = useState<GpsStatus>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const update = (patch: Partial<LocationData>) =>
    onChange({ ...value, ...patch });

  const handleFindLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg("Geolocation is not supported by this browser.");
      setStatus("error");
      return;
    }

    setStatus("locating");
    setErrorMsg("");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));

        // Accumulate all fields locally so later async steps don't clobber earlier ones
        let acc: Partial<LocationData> = {
          ...value,
          latitude: lat,
          longitude: lng,
          gpsAccuracyM: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : null,
        };
        onChange(acc);

        // Reverse geocode
        setStatus("geocoding");
        try {
          const geoRes = await fetch(`/api/geo/reverse?lat=${lat}&lng=${lng}`);
          if (geoRes.ok) {
            const { city, state } = await geoRes.json();
            acc = { ...acc, city: city || "", state: state || "" };
            onChange(acc);
          }
        } catch {
          // non-fatal — keep lat/lng, skip city/state
        }

        // SSURGO soil texture
        setStatus("soil");
        try {
          const soilRes = await fetch(`/api/geo/soil?lat=${lat}&lng=${lng}`);
          if (soilRes.ok) {
            const { texture } = await soilRes.json();
            acc = { ...acc, soilTexture: texture || "" };
            onChange(acc);
          }
        } catch {
          // non-fatal
        }

        setStatus("done");
      },
      (err) => {
        setErrorMsg(
          err.code === 1
            ? "Location permission denied. Please allow access in your browser settings."
            : "Unable to determine location. Try again."
        );
        setStatus("error");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const hasCoords = value.latitude != null && value.longitude != null;

  const statusLabel: Record<GpsStatus, string> = {
    idle: "",
    locating: "Getting GPS fix…",
    geocoding: "Looking up city & state…",
    soil: "Querying SSURGO soil data…",
    done: "",
    error: "",
  };

  return (
    <div className="space-y-4">
      {/* Location name */}
      <div className="space-y-1.5">
        <Label className="text-base">Location Name</Label>
        <Input
          value={value.location || ""}
          onChange={(e) => update({ location: e.target.value })}
          placeholder="e.g. North 40, Jones Farm"
          className="h-11"
        />
      </div>

      {/* GPS trigger */}
      <Button
        type="button"
        variant="outline"
        onClick={handleFindLocation}
        disabled={status === "locating" || status === "geocoding" || status === "soil"}
        className="w-full gap-2 h-11"
      >
        {status === "locating" || status === "geocoding" || status === "soil" ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <img src={locationIcon} alt="" className="h-4 w-4 object-contain" />
        )}
        {status !== "idle" && status !== "done" && status !== "error"
          ? statusLabel[status]
          : hasCoords
          ? "Refresh Location"
          : "Find My Location"}
      </Button>

      {status === "error" && (
        <p className="text-sm text-destructive">{errorMsg}</p>
      )}

      {/* Lat / Lng */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground uppercase tracking-wide">Latitude *</Label>
          <Input
            type="number"
            step="0.000001"
            value={value.latitude ?? ""}
            onChange={(e) => update({ latitude: e.target.value === "" ? null : Number(e.target.value) })}
            placeholder="41.5868"
            className="h-10 font-mono text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground uppercase tracking-wide">Longitude *</Label>
          <Input
            type="number"
            step="0.000001"
            value={value.longitude ?? ""}
            onChange={(e) => update({ longitude: e.target.value === "" ? null : Number(e.target.value) })}
            placeholder="-93.6250"
            className="h-10 font-mono text-sm"
          />
        </div>
      </div>

      {hasCoords && value.gpsAccuracyM != null && (
        <p className="text-xs text-muted-foreground">
          GPS accuracy: approximately {Math.round(value.gpsAccuracyM)} m
        </p>
      )}

      {/* City / State */}
      {hasCoords && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">City</Label>
            <Input
              value={value.city || ""}
              onChange={(e) => update({ city: e.target.value })}
              className="h-10"
              placeholder="Auto-populated"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">State</Label>
            <Input
              value={value.state || ""}
              onChange={(e) => update({ state: e.target.value })}
              className="h-10"
              placeholder="Auto-populated"
            />
          </div>
        </div>
      )}

      {/* Soil Texture */}
      {hasCoords && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <img src={locationIcon} alt="" className="h-4 w-4 object-contain" />
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">
              Soil Texture (SSURGO)
            </Label>
          </div>
          <Input
            value={value.soilTexture || ""}
            onChange={(e) => update({ soilTexture: e.target.value })}
            className={cn("h-10", status === "soil" && "animate-pulse")}
            placeholder={status === "soil" ? "Querying…" : "Auto-populated from SSURGO"}
          />
        </div>
      )}
    </div>
  );
}
