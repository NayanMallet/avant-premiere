// @ts-check
/**
 * Règle des dépendances de l'architecture hexagonale (voir docs/adr/0002).
 *
 *   apps/api, apps/worker  →  packages/infra  →  packages/core
 *   apps/api, apps/worker  →  packages/core
 *   apps/web               →  packages/contract (types seulement)
 *   apps/web/src : app → pages → features (par leur index) → shared
 *   packages/core          →  rien d'autre que lui-même
 *
 * @type {import("dependency-cruiser").IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: "pas-de-cycle",
      severity: "error",
      comment: "Un cycle rend le code impossible à découper et à tester isolément.",
      from: {},
      to: { circular: true },
    },
    {
      name: "core-pur",
      severity: "error",
      comment:
        "Le domaine et les cas d'usage sont du TypeScript pur : aucun paquet externe, aucun module Node.js.",
      // Les tests du cœur utilisent ses doublures (packages/core/test/fakes).
      from: { path: "^packages/core/src", pathNot: "\\.test\\.ts$" },
      to: {
        pathNot: ["^packages/core/src"],
      },
    },
    {
      name: "infra-sans-apps",
      severity: "error",
      comment: "Les adaptateurs ne connaissent ni l'API HTTP ni le worker.",
      from: { path: "^packages/infra" },
      to: { path: "^apps/" },
    },
    {
      name: "contrat-autonome",
      severity: "error",
      comment: "Le contrat ne dépend d'aucun autre paquet du dépôt.",
      from: { path: "^packages/contract" },
      to: { path: "^(apps|packages/(core|infra))/" },
    },
    {
      name: "web-isole",
      severity: "error",
      comment: "Le front ne parle au back que par HTTP : il n'importe que les types du contrat.",
      from: { path: "^apps/web" },
      to: { path: "^(apps/(api|worker)|packages/(core|infra))/" },
    },
    {
      name: "apps-independantes",
      severity: "error",
      comment: "Une application n'importe jamais une autre application.",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/", pathNot: "^apps/$1/" },
    },
    {
      name: "web-shared-autonome",
      severity: "error",
      comment: "shared/ est la base du front : il ne connaît ni les fonctionnalités, ni les pages.",
      from: { path: "^apps/web/src/shared/" },
      to: { path: "^apps/web/src/(features|pages|app)/" },
    },
    {
      name: "web-features-sous-pages",
      severity: "error",
      comment: "Une fonctionnalité ne connaît ni les pages ni le câblage de l'application.",
      from: { path: "^apps/web/src/features/" },
      to: { path: "^apps/web/src/(pages|app)/" },
    },
    {
      name: "web-features-independantes",
      severity: "error",
      comment: "Deux fonctionnalités ne s'importent pas : ce qui est commun descend dans shared/.",
      from: { path: "^apps/web/src/features/([^/]+)/" },
      to: { path: "^apps/web/src/features/", pathNot: "^apps/web/src/features/$1/" },
    },
    {
      name: "web-features-par-index",
      severity: "error",
      comment: "Hors de sa fonctionnalité, on n'importe que son index (son API publique).",
      from: { path: "^apps/web/src/(pages|app)/" },
      to: {
        path: "^apps/web/src/features/[^/]+/",
        pathNot: "^apps/web/src/features/[^/]+/index\\.ts$",
      },
    },
    {
      name: "pas-de-dependance-de-dev-en-prod",
      severity: "error",
      // env.d.ts ne fait que référencer les types de Vite (vite/client) : rien n'est embarqué.
      from: { path: "^(apps|packages)/[^/]+/src", pathNot: ["\\.test\\.ts$", "\\.d\\.ts$"] },
      to: { dependencyTypes: ["npm-dev"] },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(dist|coverage|generated)/" },
    tsPreCompilationDeps: true,
    // Seul le front déclare un alias (`@/` → apps/web/src) ; les autres paquets n'en ont pas.
    tsConfig: { fileName: "apps/web/tsconfig.app.json" },
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
    reporterOptions: {
      dot: { collapsePattern: "^(packages|apps)/[^/]+" },
    },
  },
};
