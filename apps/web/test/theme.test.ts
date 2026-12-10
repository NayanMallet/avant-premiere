import { fireEvent, screen } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { monterApplication, SANS_SESSION } from "./outils";

describe("Thème", () => {
  it("part du sombre de la maquette et bascule en clair, mémorisé", async () => {
    await monterApplication("/connexion", { "GET /comptes/moi": SANS_SESSION });
    expect(document.documentElement.dataset.theme).toBe("sombre");

    await fireEvent.click(await screen.findByRole("button", { name: "Passer en mode clair" }));

    expect(document.documentElement.dataset.theme).toBe("clair");
    expect(localStorage.getItem("avp-theme")).toBe("clair");
    expect(screen.getByRole("button", { name: "Passer en mode sombre" })).toBeDefined();
  });

  it("reprend le thème mémorisé", async () => {
    localStorage.setItem("avp-theme", "clair");

    await monterApplication("/connexion", { "GET /comptes/moi": SANS_SESSION });

    expect(document.documentElement.dataset.theme).toBe("clair");
  });
});
