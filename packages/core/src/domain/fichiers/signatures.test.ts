import { describe, expect, it } from "vitest";

import { detecterFormatAudio, detecterFormatImage } from "./signatures.js";

function octets(...parties: (string | number[])[]): Uint8Array {
  const tableau: number[] = [];
  for (const partie of parties) {
    if (typeof partie === "string") tableau.push(...new TextEncoder().encode(partie));
    else tableau.push(...partie);
  }
  return new Uint8Array([...tableau, ...Array.from({ length: 16 }, () => 0)]);
}

describe("signatures binaires (OWASP API10)", () => {
  it.each([
    ["wav", octets("RIFF", [1, 2, 3, 4], "WAVE")],
    ["wav", octets("RF64", [255, 255, 255, 255], "WAVE")],
    ["wav", octets("BW64", [255, 255, 255, 255], "WAVE")],
    ["flac", octets("fLaC")],
    ["aiff", octets("FORM", [0, 0, 0, 0], "AIFF")],
    ["aiff", octets("FORM", [0, 0, 0, 0], "AIFC")],
    ["mp3", octets("ID3", [4, 0])],
    ["mp3", octets([0xff, 0xfb, 0x90, 0x64])],
  ])("reconnaît un fichier %s", (format, entete) => {
    expect(detecterFormatAudio(entete)).toBe(format);
  });

  it.each([
    ["un PNG", octets([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a])],
    ["du texte annoncé en audio/wav", octets("bonjour tout le monde")],
    ["un RIFF qui n'est pas du WAVE (AVI)", octets("RIFF", [0, 0, 0, 0], "AVI ")],
    ["une fausse synchro MP3 (couche réservée)", octets([0xff, 0xe0])],
    ["un fichier vide", new Uint8Array()],
  ])("refuse %s", (_cas, entete) => {
    expect(detecterFormatAudio(entete)).toBeNull();
  });

  it("reconnaît les images JPEG et PNG, rien d'autre", () => {
    expect(detecterFormatImage(octets([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(detecterFormatImage(octets([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(detecterFormatImage(octets("GIF89a"))).toBeNull();
  });
});
