import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

import type { ClassValue } from "clsx";

/** Fusionne des classes Tailwind sans doublon contradictoire (utilitaire de shadcn-vue). */
export function cn(...classes: ClassValue[]): string {
  return twMerge(clsx(classes));
}
