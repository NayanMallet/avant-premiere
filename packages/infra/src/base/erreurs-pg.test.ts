import { describe, expect, it } from "vitest";

import { sansParametresSql } from "./erreurs-pg.js";

describe("erreurs de la base dans les journaux", () => {
  it("retire les valeurs recopiées par Drizzle, garde la requête", () => {
    const texte = 'Failed query: select * from "comptes" where email = $1\nparams: lea@example.com';

    expect(sansParametresSql(texte)).toBe(
      'Failed query: select * from "comptes" where email = $1\nparams: [masqués]',
    );
    expect(sansParametresSql("Error: autre chose")).toBe("Error: autre chose");
  });
});
