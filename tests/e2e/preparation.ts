import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

/** Le worker tourne déjà sur le poste : rien à arrêter à la fin. */
function arreterRien(): void {
  // Rien à faire.
}

/**
 * Démarre le worker pour la durée des parcours, sauf s'il tourne déjà sur le
 * poste (E2E_WORKER_EXTERNE=1). Renvoie l'arrêt, appelé par Playwright à la fin.
 */
export default async function preparer(): Promise<() => void> {
  if (process.env.E2E_WORKER_EXTERNE === "1") return arreterRien;
  const dossier = fileURLToPath(new URL("../../apps/worker", import.meta.url));
  const worker = spawn(
    "pnpm",
    ["exec", "tsx", "--env-file-if-exists=../../.env", "src/worker.ts"],
    {
      cwd: dossier,
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  await new Promise<void>((resoudre, rejeter) => {
    const delai = setTimeout(() => {
      rejeter(new Error("Le worker n'a pas démarré en 60 s."));
    }, 60_000);
    worker.stdout.on("data", (morceau: Buffer) => {
      if (morceau.toString().includes("worker prêt")) {
        clearTimeout(delai);
        resoudre();
      }
    });
    worker.once("exit", (code) => {
      clearTimeout(delai);
      rejeter(new Error(`Le worker s'est arrêté (code ${String(code)}).`));
    });
  });
  worker.stdout.resume();
  return () => {
    worker.kill("SIGTERM");
  };
}
