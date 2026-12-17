"use client";

import * as React from "react";
import { FileUp, Loader2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_FILE_BYTES, ACCEPTED_EXTENSIONS } from "@/lib/validation";
import { cn } from "@/lib/utils";

export function FileDropzone({
  onFile,
  parsing,
  disabled,
}: {
  onFile: (file: File) => void;
  parsing: boolean;
  disabled?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const handleFiles = React.useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (file) onFile(file);
    },
    [onFile],
  );

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label="Choose or drop a spreadsheet to import"
      aria-busy={parsing}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (!disabled && !parsing) inputRef.current?.click();
        }
      }}
      onClick={(event) => {
        if (event.target === inputRef.current) return;
        if (!disabled && !parsing) inputRef.current?.click();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (disabled) return;
        handleFiles(event.dataTransfer.files);
      }}
      className={cn(
        "relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-14 text-center transition-colors",
        dragging ? "border-primary bg-primary-muted/60" : "border-border bg-card",
        disabled && "opacity-60",
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS.join(",")}
        className="sr-only"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = "";
        }}
        disabled={disabled}
        aria-label="Choose a spreadsheet to import"
      />

      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-muted text-primary">
        {parsing ? (
          <Loader2 className="h-6 w-6 animate-spin" />
        ) : (
          <UploadCloud className="h-6 w-6" />
        )}
      </div>

      <p className="mt-4 text-[15px] font-medium">
        {parsing ? "Reading your file…" : "Drop a spreadsheet here"}
      </p>
      <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">
        CSV, XLSX or XLS up to {Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB. We'll show you the
        first 10 rows and a cleaning report before anything is saved.
      </p>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-4 bg-card"
        onClick={(event) => {
          event.stopPropagation();
          inputRef.current?.click();
        }}
        disabled={disabled || parsing}
        aria-busy={parsing}
      >
        {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
        {parsing ? "Working…" : "Choose file"}
      </Button>
    </div>
  );
}
