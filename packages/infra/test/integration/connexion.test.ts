import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { describe, expect, it } from "vitest";

import { connecterBase } from "../../src/base/client.js";

describe("Connexion à la base", () => {
  it("survit à l'arrêt du serveur quand des connexions sont au repos", async () => {
    const conteneur = await new PostgreSqlContainer("postgres:18.7-alpine").start();
    const connexion = connecterBase({ url: conteneur.getConnectionUri() });
    await Promise.all([connexion.joignable(), connexion.joignable(), connexion.joignable()]);

    // Le serveur coupe les connexions au repos (57P01) : sans écouteur, le processus tombait.
    await conteneur.stop();
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(await connexion.joignable()).toBe(false);
    await connexion.fermer();
  });
});
