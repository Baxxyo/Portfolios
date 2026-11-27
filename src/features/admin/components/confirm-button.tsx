"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/dialog";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";

/** Button that asks for confirmation in an accessible dialog before running `onConfirm`. */
export function ConfirmButton({
  children,
  message,
  onConfirm,
  variant = "secondary",
  size = "sm",
  confirmLabel,
  disabled,
  className,
  ariaLabel,
}: {
  children: ReactNode;
  message: string;
  onConfirm: () => Promise<void> | void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  confirmLabel?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const t = useTranslations("admin.common");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const id = useId();
  return (
    <>
      <Button variant={variant} size={size} disabled={disabled || pending} onClick={() => setOpen(true)} className={className} aria-label={ariaLabel}>
        {children}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={id}>
        <p id={id} className="text-base text-white">
          {message}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("cancel")}
          </Button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            disabled={pending}
            onClick={async () => {
              setPending(true);
              try {
                await onConfirm();
              } finally {
                setPending(false);
                setOpen(false);
              }
            }}
          >
            {confirmLabel ?? t("confirm")}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
