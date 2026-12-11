"use client";
import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { t } from "@/lib/i18n/sr";
import { Button } from "./button";

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}

const sizes = { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" };

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Modal({ open, onOpenChange, title, description, children, footer, size = "md" }: ModalProps) {
  const reducedMotion = useReducedMotion();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0 : 0.16 }} />
            </Dialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 grid items-end sm:place-items-center sm:p-4">
              <Dialog.Content asChild forceMount {...(!description && { "aria-describedby": undefined })}>
                <motion.div
                  className={cn(
                    "pointer-events-auto flex max-h-[calc(100dvh-max(12px,env(safe-area-inset-top)))] min-w-0 w-full flex-col overflow-hidden rounded-t-[22px] border border-line bg-surface shadow-[var(--shadow-pop)] outline-none [--dialog-gutter:1rem]",
                    "sm:max-h-[calc(100dvh-2rem)] sm:rounded-[22px] sm:[--dialog-gutter:1.5rem]",
                    sizes[size],
                  )}
                  initial={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
                  transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.2, 0.7, 0.2, 1] }}
                >
                  <div className="flex shrink-0 items-start justify-between gap-3 px-[var(--dialog-gutter)] pb-3 pt-4 sm:pt-5">
                    <div className="min-w-0">
                      <Dialog.Title className="break-words pt-1 text-lg font-bold leading-snug tracking-tight">{title}</Dialog.Title>
                      {description && <Dialog.Description className="mt-1 break-words text-sm leading-relaxed text-muted">{description}</Dialog.Description>}
                    </div>
                    <Dialog.Close asChild>
                      <Button variant="ghost" size="icon-sm" className="shrink-0" aria-label={t.common.close}><X /></Button>
                    </Dialog.Close>
                  </div>
                  {children && (
                    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-[var(--dialog-gutter)] pb-4">
                      {children}
                    </div>
                  )}
                  {footer && (
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line/60 bg-surface px-[var(--dialog-gutter)] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:pb-3">
                      {footer}
                    </div>
                  )}
                  {!footer && <div className="shrink-0 pb-[env(safe-area-inset-bottom)] sm:hidden" />}
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

export function ConfirmDialog({
  open, onOpenChange, title, description, confirmLabel = t.common.confirm, tone = "danger", onConfirm, loading, children,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: React.ReactNode; confirmLabel?: string;
  tone?: "danger" | "primary"; onConfirm: () => void; loading?: boolean; children?: React.ReactNode;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>{t.common.cancel}</Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
