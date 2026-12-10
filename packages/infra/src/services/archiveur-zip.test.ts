import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, inflateRawSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { ArchiveurZip } from "./archiveur-zip.js";

const horloge = { maintenant: () => new Date("2026-12-10T14:30:08Z") };

/** Relit l'archive par son répertoire central, comme le ferait un outil de décompression. */
function relire(archive: Buffer): Map<string, string> {
  const fin = archive.length - 22;
  expect(archive.readUInt32LE(fin)).toBe(0x06054b50);
  const nombre = archive.readUInt16LE(fin + 10);
  let curseur = archive.readUInt32LE(fin + 16);
  const fichiers = new Map<string, string>();
  for (let i = 0; i < nombre; i += 1) {
    expect(archive.readUInt32LE(curseur)).toBe(0x02014b50);
    const crc = archive.readUInt32LE(curseur + 16);
    const taille = archive.readUInt32LE(curseur + 20);
    const longueurNom = archive.readUInt16LE(curseur + 28);
    const local = archive.readUInt32LE(curseur + 42);
    const nom = archive.toString("utf8", curseur + 46, curseur + 46 + longueurNom);
    const debut = local + 30 + archive.readUInt16LE(local + 26);
    const contenu = inflateRawSync(archive.subarray(debut, debut + taille));
    expect(crc32(contenu)).toBe(crc);
    fichiers.set(nom, contenu.toString("utf8"));
    curseur += 46 + longueurNom;
  }
  return fichiers;
}

describe("archive ZIP de l'export", () => {
  const fichiers = [
    { nom: "LISEZMOI.txt", contenu: new TextEncoder().encode("Bonjour") },
    { nom: "données.json", contenu: new TextEncoder().encode('{"é":1}'.repeat(50)) },
  ];

  it("contient chaque fichier, compressé, avec son nom UTF-8 et son CRC", async () => {
    const archive = Buffer.from(await new ArchiveurZip(horloge).zipper(fichiers));
    const relus = relire(archive);
    expect([...relus.keys()]).toEqual(["LISEZMOI.txt", "données.json"]);
    expect(relus.get("données.json")).toBe('{"é":1}'.repeat(50));
  });

  it("est lisible par unzip quand l'outil est installé", async () => {
    const dossier = mkdtempSync(join(tmpdir(), "zip-"));
    try {
      const chemin = join(dossier, "export.zip");
      writeFileSync(chemin, await new ArchiveurZip(horloge).zipper(fichiers));
      let sortie: string;
      try {
        sortie = execFileSync("unzip", ["-t", chemin], { encoding: "utf8" });
      } catch (erreur) {
        if ((erreur as NodeJS.ErrnoException).code === "ENOENT") return;
        throw erreur;
      }
      expect(sortie).toContain("No errors detected");
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });
});
