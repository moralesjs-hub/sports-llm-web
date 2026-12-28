"use client";

import { AlertCircle, Loader2, X } from "lucide-react";
import type { PendingImage } from "@/lib/image-attachments";

export interface ImageAttachmentBarProps {
  images: PendingImage[];
  onRemove: (id: string) => void;
  isProcessing?: boolean;
  error?: string | null;
  onDismissError?: () => void;
}

export function ImageAttachmentBar({
  images,
  onRemove,
  isProcessing = false,
  error = null,
  onDismissError,
}: ImageAttachmentBarProps) {
  if (images.length === 0 && !isProcessing && !error) {
    return null;
  }

  return (
    <div className="mb-2.5 flex flex-col gap-2">
      {(images.length > 0 || isProcessing) && (
        <div className="flex flex-wrap items-start gap-3 pt-1.5">
          {images.map((img) => (
            <div
              key={img.id}
              title={img.name}
              className="relative flex w-14 flex-col items-center gap-1"
            >
              <div className="h-14 w-14 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() => onRemove(img.id)}
                aria-label={`Remove ${img.name}`}
                title={`Remove ${img.name}`}
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 text-zinc-300 transition-colors hover:border-zinc-500 hover:bg-zinc-800 hover:text-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
              >
                <X className="h-3 w-3" strokeWidth={1.75} />
              </button>
              <span className="w-full truncate text-center text-[11px] leading-none tabular-nums text-zinc-400">
                {img.sizeKB} KB
              </span>
            </div>
          ))}

          {isProcessing && (
            <div
              aria-live="polite"
              className="flex h-14 items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs text-zinc-300"
            >
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-zinc-400"
                strokeWidth={1.75}
              />
              <span>Optimizing image...</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-red-300"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle
              className="h-3.5 w-3.5 shrink-0 text-red-400"
              strokeWidth={1.75}
            />
            <span className="leading-snug">{error}</span>
          </div>
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss error"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
            >
              <X className="h-3 w-3" strokeWidth={1.75} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
