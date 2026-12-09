// @ts-check
/**
 * Règle des dépendances de l'architecture hexagonale (voir docs/adr/0002).
 *
 *   apps/api, apps/worker  →  packages/infra  →  packages/core
 *   apps/api, apps/worker  →  packages/core
 *   apps/web               →  packages/contract (types seulement)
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
      name: "pas-de-dependance-de-dev-en-prod",
      severity: "error",
      from: { path: "^(apps|packages)/[^/]+/src", pathNot: "\\.test\\.ts$" },
      to: { dependencyTypes: ["npm-dev"] },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(dist|coverage|generated)/" },
    tsPreCompilationDeps: true,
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
