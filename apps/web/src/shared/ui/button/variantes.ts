import { cva } from "class-variance-authority";

import type { VariantProps } from "class-variance-authority";

/** Boutons de la maquette : principal (accent orange), secondaire, icône. */
export const variantesBouton = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-bold no-underline transition-colors disabled:cursor-not-allowed",
  {
    variants: {
      variante: {
        principal:
          "min-h-12 rounded-3xl bg-primary px-[22px] text-[15px] font-extrabold text-primary-foreground hover:brightness-105 disabled:bg-muted-2 disabled:text-muted-foreground disabled:brightness-100",
        secondaire:
          "min-h-11 rounded-[22px] border border-input bg-muted px-4 text-sm text-foreground hover:bg-muted-2",
        icone: "size-11 shrink-0 rounded-[22px] bg-transparent text-foreground-2 hover:bg-muted",
        lien: "min-h-6 p-0 text-[13px] text-primary-text underline underline-offset-[3px]",
      },
    },
    defaultVariants: { variante: "principal" },
  },
);

export type VariantesBouton = VariantProps<typeof variantesBouton>;
