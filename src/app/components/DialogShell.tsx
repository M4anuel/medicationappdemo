import { motion } from "motion/react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

interface DialogShellProps {
  children: ReactNode;
  onClose: () => void;
}

export function DialogShell({ children, onClose }: DialogShellProps) {
  return (
    <div onClick={onClose} className="absolute inset-0 z-50 flex items-end justify-center bg-[#1c231f]/45 p-3 backdrop-blur-sm">
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-[2rem] border border-border bg-card shadow-2xl"
      >
        <div className="flex shrink-0 justify-end px-5 pt-4">
          <button onClick={onClose} className="rounded-full bg-secondary p-2" aria-label="Close dialog"><X size={18} /></button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}
