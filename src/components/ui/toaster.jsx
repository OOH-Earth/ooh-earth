// @ts-nocheck -- intentionally excluded from typecheck (jsconfig.json), see TECHNICAL_DEBT_REGISTER.md
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
} from "@/components/ui/toast";

const SUCCESS_MS = 8000;

// Ordinary confirmations leave by themselves. Errors, and messages with an action, stay.
// The timer stops while someone is pointing at or focused inside the message.
function ToastItem({ title, description, action, onOpenChange, duration, ...props }) {
  const [held, setHeld] = useState(false);
  const leaves = props.variant !== "destructive" && !action;
  useEffect(() => {
    if (!leaves || held) return undefined;
    const timer = setTimeout(() => onOpenChange?.(false), duration ?? SUCCESS_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaves, held]);

  return (
    <Toast
      {...props}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="grid min-w-0 gap-1">
        {title && <ToastTitle>{title}</ToastTitle>}
        {description && <ToastDescription>{description}</ToastDescription>}
      </div>
      {action}
      <ToastClose onClick={() => onOpenChange?.(false)} />
    </Toast>
  );
}

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider>
      {toasts
        .filter((t) => t.open !== false)
        .map(({ id, open: _open, ...props }) => (
          <ToastItem key={id} {...props} />
        ))}
    </ToastProvider>
  );
} 
