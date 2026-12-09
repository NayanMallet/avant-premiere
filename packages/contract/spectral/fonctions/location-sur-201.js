/**
 * Une réponse 201 porte l'en-tête Location, sauf si l'opération explique dans
 * x-sans-location pourquoi la ressource créée n'a pas d'URI propre.
 *
 * @param {{ responses?: Record<string, { headers?: Record<string, unknown> }>, "x-sans-location"?: string }} operation
 * @returns {{ message: string }[]}
 */
export default function locationSur201(operation) {
  const creee = operation.responses?.["201"];
  if (creee === undefined) return [];
  const aLocation = Object.keys(creee.headers ?? {}).some(
    (nom) => nom.toLowerCase() === "location",
  );
  const exception = operation["x-sans-location"];
  if (!aLocation && typeof exception !== "string") {
    return [{ message: "201 sans en-tête Location ni justification x-sans-location." }];
  }
  if (aLocation && exception !== undefined) {
    return [{ message: "x-sans-location alors que la réponse 201 porte Location." }];
  }
  return [];
}
