import type { components, paths } from "@avant-premiere/contract";

type Schemas = components["schemas"];

export type Son = Schemas["Son"];
export type VersionListee = Schemas["VersionListee"];
export type Visibilite = Schemas["Visibilite"];
export type Genre = Schemas["Genre"];
export type StatutTraitement = Schemas["StatutTraitement"];
export type ModificationSon = Schemas["ModificationSon"];

type ParametresListe = NonNullable<paths["/sons"]["get"]["parameters"]["query"]>;
export type TriSons = NonNullable<ParametresListe["tri"]>;

/** Filtres de la liste des sons (écran 6), repris des paramètres de GET /sons. */
export interface FiltresSons {
  readonly visibilite?: Visibilite | undefined;
  readonly q?: string | undefined;
  readonly tri?: TriSons | undefined;
  readonly page?: number | undefined;
}
