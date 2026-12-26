import { randomUUID } from "node:crypto";
import {
  open,
  readFile as readTextFile,
  readdir,
  rename,
  rm,
  stat,
} from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getLogger } from "./logger.ts";

const logger = getLogger("file_util");

export function getProjectRoot() {
  return fileURLToPath(new URL("../..", import.meta.url));
}

export function pathFromRoot(...paths: string[]) {
  return join(getProjectRoot(), ...paths);
}

export function pathInDataDirectory(...paths: string[]) {
  return pathFromRoot("data", ...paths);
}

export async function appendToFileWithBackup(
  content: string,
  ...paths: string[]
) {
  const fullPath = pathInDataDirectory(...paths);
  logger.debug(`Backing up ${fullPath}.`);
  const existingContent = await readTextFile(fullPath, "utf8");
  await writeAtomically(fullPath + ".bak", existingContent);
  logger.debug(`Backup saved to ${fullPath}.bak.`);
  await writeAtomically(fullPath, existingContent + content);
  logger.debug(`Appended ${content.length} char(s) to ${fullPath}.`);
}

export async function appendToFile(content: string, ...paths: string[]) {
  const filePath = pathInDataDirectory(...paths);
  logger.debug(`Appending ${content.length} char(s) to ${filePath}.`);
  const existingContent = await readTextFile(filePath, "utf8");
  await writeAtomically(filePath, existingContent + content);
  logger.debug(`Append completed for ${filePath}.`);
}

export async function saveFile(content: string, ...paths: string[]) {
  const filePath = pathInDataDirectory(...paths);
  logger.debug(`Saving file ${filePath}.`);
  await writeAtomically(filePath, content);
}

async function writeAtomically(filePath: string, content: string) {
  const temporaryPath = join(
    dirname(filePath),
    `.${basename(filePath)}.${randomUUID()}.tmp`,
  );
  let temporaryFile;

  try {
    logger.debug(`Writing temporary file for ${filePath}.`);
    temporaryFile = await open(temporaryPath, "wx");
    await temporaryFile.writeFile(content, "utf8");
    await temporaryFile.sync();
    await temporaryFile.close();
    temporaryFile = undefined;
    await rename(temporaryPath, filePath);
    logger.debug(`Atomically replaced ${filePath}.`);
  } catch (error) {
    logger.error(`Failed to atomically write ${filePath}: ${error}`);
    throw error;
  } finally {
    try {
      await temporaryFile?.close();
    } finally {
      await rm(temporaryPath, { force: true });
    }
  }
}

export async function readFile(...paths: string[]) {
  const filePath = pathInDataDirectory(...paths);
  try {
    await stat(filePath);
  } catch {
    logger.error(`File not found: ${filePath}`);
    throw Error(`File ${filePath} does not exist.`);
  }
  logger.debug(`Retrieving file ${filePath}.`);
  return readTextFile(filePath, "utf8");
}

export async function fileExists(...paths: string[]) {
  const filePath = pathInDataDirectory(...paths);
  let exists: boolean;
  try {
    await stat(filePath);
    exists = true;
  } catch {
    exists = false;
  }
  logger.debug(`File ${filePath} ${exists ? "exist" : "does not exist"}.`);
  return exists;
}

export async function ls(...paths: string[]) {
  return await readdir(pathInDataDirectory(...paths));
}
