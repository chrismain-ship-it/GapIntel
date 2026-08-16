import { useRef, useState } from "react";
import { Camera, Plus, X, Upload, Loader2, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRequestUploadUrl } from "@workspace/api-client-react";

interface MultiPhotoCaptureProps {
  value?: string[];
  onChange: (paths: string[]) => void;
  disabled?: boolean;
  max?: number;
}

interface PhotoItem {
  /** Object-storage path once uploaded; undefined while uploading */
  path?: string;
  /** Local blob URL for preview */
  preview: string;
  uploading: boolean;
  error: boolean;
}

export function MultiPhotoCapture({
  value = [],
  onChange,
  disabled,
  max = 10,
}: MultiPhotoCaptureProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestUpload = useRequestUploadUrl();

  // Local state tracks in-flight uploads so we can show spinners
  const [uploading, setUploading] = useState<PhotoItem[]>([]);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const handleAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    // reset so the same file can be picked again
    e.target.value = "";

    const slots: PhotoItem[] = files.map((f) => ({
      preview: URL.createObjectURL(f),
      uploading: true,
      error: false,
    }));
    setUploading((prev) => [...prev, ...slots]);

    const results = await Promise.all(
      files.map(async (file, i) => {
        try {
          const { uploadURL, objectPath } = await requestUpload.mutateAsync({
            data: {
              name: file.name,
              size: file.size,
              contentType: file.type || "image/jpeg",
            },
          });
          await fetch(uploadURL, {
            method: "PUT",
            body: file,
            headers: { "Content-Type": file.type || "image/jpeg" },
          });
          return { index: i, path: objectPath, ok: true };
        } catch {
          return { index: i, path: null, ok: false };
        }
      }),
    );

    // Commit successful uploads to the value array
    const newPaths = results.filter((r) => r.ok && r.path).map((r) => r.path as string);
    onChange([...value, ...newPaths]);

    // Clear the in-flight slots (done or errored)
    setUploading((prev) => {
      const keep = prev.filter((_, idx) => {
        const matched = results.find((r) => r.index === idx - (prev.length - slots.length));
        return matched && !matched.ok; // keep errored ones briefly so user sees them
      });
      return keep;
    });
    // Just clear everything after a tick (errors are logged, not persisted)
    setTimeout(() => setUploading([]), 50);
  };

  const handleRemove = (idx: number) => {
    const next = [...value];
    next.splice(idx, 1);
    onChange(next);
  };

  const canAdd = !disabled && value.length + uploading.length < max;
  const allPaths = value;

  return (
    <>
      {/* ── Grid ── */}
      <div className="flex flex-wrap gap-3">
        {/* Existing saved photos */}
        {allPaths.map((path, idx) => (
          <div key={path} className="relative w-28 h-28 rounded-xl overflow-hidden border shadow-sm bg-black group flex-shrink-0">
            <img
              src={`/api/storage/objects/${path}`}
              alt={`Photo ${idx + 1}`}
              className="w-full h-full object-cover"
            />
            {/* Overlay actions */}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
              <button
                type="button"
                onClick={() => setLightbox(`/api/storage/objects/${path}`)}
                className="w-8 h-8 rounded-full bg-white/90 text-black flex items-center justify-center hover:bg-white"
              >
                <ZoomIn size={14} />
              </button>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="w-8 h-8 rounded-full bg-white/90 text-destructive flex items-center justify-center hover:bg-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="absolute bottom-1 left-1 text-[10px] font-bold text-white bg-black/50 rounded px-1">
              {idx + 1}
            </div>
          </div>
        ))}

        {/* In-flight uploads */}
        {uploading.map((item, idx) => (
          <div key={idx} className="relative w-28 h-28 rounded-xl overflow-hidden border shadow-sm bg-black flex-shrink-0">
            <img src={item.preview} alt="Uploading…" className="w-full h-full object-cover opacity-40" />
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white gap-1">
              {item.error ? (
                <X size={20} className="text-red-400" />
              ) : (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  <span className="text-[10px]">Uploading</span>
                </>
              )}
            </div>
          </div>
        ))}

        {/* Add button */}
        {canAdd && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "w-28 h-28 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 transition-colors flex-shrink-0",
              "hover:bg-primary/5 hover:border-primary text-muted-foreground hover:text-primary",
            )}
          >
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <Camera size={18} />
            </div>
            <span className="text-[11px] font-medium">Add Photo</span>
          </button>
        )}

        {/* Empty state (no photos, no upload in progress) */}
        {allPaths.length === 0 && uploading.length === 0 && !canAdd && (
          <div className="text-sm text-muted-foreground italic">No photos captured.</div>
        )}
      </div>

      {/* Count hint */}
      {allPaths.length > 0 && (
        <p className="text-xs text-muted-foreground mt-1">
          {allPaths.length} photo{allPaths.length !== 1 ? "s" : ""} saved
          {canAdd && ` · tap + to add more (max ${max})`}
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="hidden"
        onChange={handleAdd}
        disabled={disabled || !canAdd}
      />

      {/* ── Lightbox ── */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[200] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 text-white bg-white/10 hover:bg-white/20 rounded-full p-2"
            onClick={() => setLightbox(null)}
          >
            <X size={22} />
          </button>
          <img
            src={lightbox}
            alt="Full size"
            className="max-w-full max-h-full rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
