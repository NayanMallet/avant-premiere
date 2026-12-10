import type { DepotExports, Export, IdCompte, IdExport } from "../../src/index.js";

export class ExportsEnMemoire implements DepotExports {
  readonly lignes = new Map<IdExport, Export>();

  ajouter(exportation: Export): Promise<void> {
    this.lignes.set(exportation.id, exportation);
    return Promise.resolve();
  }

  trouverParId(id: IdExport): Promise<Export | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  enregistrer(exportation: Export): Promise<void> {
    this.lignes.set(exportation.id, exportation);
    return Promise.resolve();
  }

  enPreparation(compteId: IdCompte): Promise<Export | null> {
    const trouve = [...this.lignes.values()].find(
      (exportation) => exportation.compteId === compteId && exportation.preteLe === null,
    );
    return Promise.resolve(trouve ?? null);
  }

  listerExpires(maintenant: Date): Promise<readonly Export[]> {
    return Promise.resolve(
      [...this.lignes.values()].filter(
        (exportation) =>
          exportation.expireLe !== null && exportation.expireLe.getTime() <= maintenant.getTime(),
      ),
    );
  }

  supprimer(id: IdExport): Promise<void> {
    this.lignes.delete(id);
    return Promise.resolve();
  }

  listerIdsDuCompte(compteId: IdCompte): Promise<readonly IdExport[]> {
    return Promise.resolve(
      [...this.lignes.values()]
        .filter((exportation) => exportation.compteId === compteId)
        .map((exportation) => exportation.id),
    );
  }
}
