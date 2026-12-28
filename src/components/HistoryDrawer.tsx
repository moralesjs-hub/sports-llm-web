"use client";

import { useEffect, useRef, useState } from "react";
import { History, MessageSquare, Plus, Trash2, X } from "lucide-react";
import {
  formatRelativeTime,
  type SavedConversation,
} from "@/lib/chat-history";

export interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  conversations: SavedConversation[];
  activeId: string | null;
  onSelect: (conv: SavedConversation) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryDrawer({
  open,
  onClose,
  conversations,
  activeId,
  onSelect,
  onNewChat,
  onDelete,
  onClearAll,
}: HistoryDrawerProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open || conversations.length === 0) {
      setConfirmingClear(false);
    }
  }, [open, conversations.length]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      closeButtonRef.current?.focus();
    } else if (!open && wasOpenRef.current) {
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus();
      }
      previousFocusRef.current = null;
    }
    wasOpenRef.current = open;
  }, [open]);

  return (
    <div
      className={`fixed inset-0 z-40 transition-opacity duration-200 ${
        open
          ? "pointer-events-auto visible opacity-100"
          : "pointer-events-none invisible opacity-0"
      }`}
      aria-hidden={!open}
    >
      {/* Solid dark scrim (no blur) */}
      <div
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over panel */}
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Chat history"
        className={`relative flex h-full w-full max-w-xs flex-col rounded-r-xl border-r border-zinc-800 bg-[#0e0e10] transition-transform duration-200 ease-out sm:w-80 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-zinc-800 bg-[#0a0a0b] px-4 py-3.5 sm:rounded-tr-xl">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-zinc-400" strokeWidth={1.75} />
            <h2 className="font-display text-sm font-semibold tracking-tight text-zinc-100">
              History
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              New chat
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close history"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-500">
                <MessageSquare className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <p className="mt-3 text-sm font-medium text-zinc-200">
                No saved chats yet.
              </p>
              <p className="mt-1 max-w-[14rem] text-xs leading-relaxed text-zinc-400">
                Your conversations save right in this browser.
              </p>
            </div>
          ) : (
            <ul
              aria-label="Saved conversations"
              className="divide-y divide-zinc-800/80 border-b border-zinc-800/80"
            >
              {conversations.map((conv) => {
                const isActive = conv.id === activeId;
                const messageCount = conv.messages.length;
                const messageLabel =
                  messageCount === 1 ? "1 message" : `${messageCount} messages`;
                const relativeTime = formatRelativeTime(conv.updatedAt);

                return (
                  <li
                    key={conv.id}
                    className={`flex items-center gap-1 px-2 py-1.5 transition-colors ${
                      isActive ? "bg-zinc-900" : "hover:bg-zinc-900/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(conv);
                        onClose();
                      }}
                      aria-current={isActive ? "true" : undefined}
                      className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg px-2 py-2 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400"
                    >
                      <span
                        className="mt-1 flex h-3.5 w-3.5 shrink-0 items-center justify-center"
                        aria-hidden="true"
                      >
                        {isActive ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                        ) : (
                          <MessageSquare
                            className="h-3.5 w-3.5 text-zinc-500"
                            strokeWidth={1.75}
                          />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-medium ${
                            isActive ? "text-zinc-50" : "text-zinc-200"
                          }`}
                        >
                          {conv.title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-xs tabular-nums text-zinc-400">
                          <span>{messageLabel}</span>
                          {relativeTime && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{relativeTime}</span>
                            </>
                          )}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(conv.id)}
                      aria-label={`Delete chat: ${conv.title}`}
                      title="Delete chat"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {conversations.length > 0 && (
          <div className="border-t border-zinc-800 bg-[#0a0a0b] px-4 py-3 sm:rounded-br-xl">
            {confirmingClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingClear(false);
                    onClearAll();
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-red-400 transition-colors hover:border-zinc-600 hover:bg-zinc-800 hover:text-red-300"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingClear(false)}
                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingClear(true)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                Clear all
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
