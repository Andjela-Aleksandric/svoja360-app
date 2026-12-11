"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Save } from "lucide-react";
import { t } from "@/lib/i18n/sr";
import { Button } from "./button";

export function SaveBar({ dirty, saving, onSave }: { dirty: boolean; saving: boolean; onSave: () => void }) {
  const reducedMotion = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {dirty && (
        <motion.div
          className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 px-[var(--page-gutter)] md:bottom-5 md:left-[var(--sidebar-w)]"
          initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
          transition={{ duration: reducedMotion ? 0 : 0.16 }}
        >
          <div className="pointer-events-auto mx-auto flex w-full max-w-[var(--page-width)] items-center justify-between gap-3 rounded-[16px] border border-line bg-surface px-3 py-2 shadow-[var(--shadow-pop)] sm:px-4">
            <span role="status" className="min-w-0 text-sm font-semibold text-muted">{t.strength.unsaved}</span>
            <Button type="button" variant="accent" className="shrink-0" onClick={onSave} loading={saving}>
              <Save className="size-4" />{t.common.save}
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
