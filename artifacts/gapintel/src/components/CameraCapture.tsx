import { useState, useRef, useEffect } from "react";
import { Camera, Image as ImageIcon, RefreshCcw, X, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRequestUploadUrl } from "@workspace/api-client-react";

interface CameraCaptureProps {
  value?: string | null;
  onChange: (path: string) => void;
  disabled?: boolean;
}

export function CameraCapture({ value, onChange, disabled }: CameraCaptureProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const requestUpload = useRequestUploadUrl();

  // If there's an existing object path and no local preview, set preview to the object URL
  useEffect(() => {
    if (value && !preview) {
      setPreview(`/api/storage/objects/${value}`);
    }
  }, [value, preview]);

  const handleCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Create a local object URL for immediate preview
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    
    // Upload process
    try {
      setIsUploading(true);
      const { uploadURL, objectPath } = await requestUpload.mutateAsync({
        data: {
          name: file.name,
          size: file.size,
          contentType: file.type || "image/jpeg"
        }
      });
      
      // PUT to the upload URL
      await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type || "image/jpeg",
        }
      });
      
      onChange(objectPath);
    } catch (err) {
      console.error("Upload failed", err);
      // fallback handling could go here
    } finally {
      setIsUploading(false);
    }
  };

  const handleClear = () => {
    setPreview(null);
    onChange("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <input 
        type="file" 
        accept="image/*" 
        capture="environment" 
        className="hidden" 
        ref={fileInputRef}
        onChange={handleCapture}
        disabled={disabled || isUploading}
      />
      
      {!preview ? (
        <div 
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "w-full h-48 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-3 transition-colors cursor-pointer",
            disabled ? "opacity-50 cursor-not-allowed bg-muted" : "hover:bg-muted/50 border-border"
          )}
        >
          <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <Camera size={28} />
          </div>
          <div className="text-sm font-medium text-muted-foreground">Tap to take photo</div>
        </div>
      ) : (
        <div className="relative w-full rounded-xl overflow-hidden border shadow-sm aspect-video bg-black group">
          <img 
            src={preview} 
            alt="Field capture" 
            className="w-full h-full object-cover transition-opacity duration-300"
            style={{ opacity: isUploading ? 0.5 : 1 }}
          />
          
          {isUploading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
              <Upload className="animate-bounce mb-2" size={32} />
              <span className="text-sm font-medium bg-black/50 px-3 py-1 rounded-full">Uploading...</span>
            </div>
          )}
          
          {!disabled && !isUploading && (
            <div className="absolute top-2 right-2 flex gap-2">
              <Button 
                type="button" 
                size="icon" 
                variant="secondary" 
                className="h-10 w-10 rounded-full shadow-lg opacity-90 hover:opacity-100"
                onClick={() => fileInputRef.current?.click()}
              >
                <RefreshCcw size={18} />
              </Button>
              <Button 
                type="button" 
                size="icon" 
                variant="destructive" 
                className="h-10 w-10 rounded-full shadow-lg opacity-90 hover:opacity-100"
                onClick={handleClear}
              >
                <X size={18} />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
