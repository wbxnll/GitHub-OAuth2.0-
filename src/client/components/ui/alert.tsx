import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

type AlertVariant = "default" | "success" | "warning" | "danger";

type AlertProps = HTMLAttributes<HTMLElement> & {
  variant?: AlertVariant;
};

export function Alert({ className, variant = "default", ...props }: AlertProps) {
  return <section className={cn("ui-alert", `ui-alert-${variant}`, className)} {...props} />;
}
