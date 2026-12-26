import { join } from "node:path";
import { fileURLToPath } from "node:url";

export function getProjectRoot() {
  return fileURLToPath(new URL("../..", import.meta.url));
}

export function pathFromRoot(...paths: string[]) {
  return join(getProjectRoot(), ...paths);
}

export function pathInDataDirectory(...paths: string[]) {
  return pathFromRoot("data", ...paths);
}
