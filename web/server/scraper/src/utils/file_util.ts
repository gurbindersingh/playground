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
import { getLogger } from "./logger.ts";
import { pathInDataDirectory } from "./paths.ts";

export { getProjectRoot, pathFromRoot, pathInDataDirectory } from "./paths.ts";

const logger = getLogger("file_util");

export async function appendToFileWithBackup(
  content: string,
  ...paths: string[]
) {
  const fullPath = pathInDataDirectory(...paths);
  logger.debug(`Backing up ${fullPath}.`);
  await appendContent(fullPath, content, true);
  logger.debug(`Appended ${content.length} char(s) to ${fullPath}.`);
}

export async function appendToFile(content: string, ...paths: string[]) {
  const filePath = pathInDataDirectory(...paths);
  logger.debug(`Appending ${content.length} char(s) to ${filePath}.`);
  await appendContent(filePath, content);
  logger.debug(`Append completed for ${filePath}.`);
}

async function appendContent(
  filePath: string,
  content: string,
  createBackup = false,
) {
  const existingContent = await readTextFile(filePath, "utf8");
  if (createBackup) {
    await writeWithBackup(filePath, existingContent + content);
    return;
  }
  await writeAtomically(filePath, existingContent + content);
}

export async function saveFile(content: string, ...paths: string[]) {
  const filePath = pathInDataDirectory(...paths);
  logger.debug(`Saving file ${filePath} with backup.`);
  await writeWithBackup(filePath, content);
}

/**
 * Replaces a file after moving its current contents to a `.bak` file.
 * If promotion of the staged replacement fails, this attempts to restore the
 * original file.
 *
 * @param filePath Absolute path to the file to replace.
 * @param content New UTF-8 content for the file.
 */
async function writeWithBackup(filePath: string, content: string) {
  const temporaryPath = await writeTemporaryFile(filePath, content);
  const backupPath = filePath + ".bak";
  let originalMoved = false;

  try {
    try {
      await rename(filePath, backupPath);
      originalMoved = true;
    } catch (error) {
      if (!isNotFoundError(error)) {
        throw error;
      }
    }

    try {
      await rename(temporaryPath, filePath);
    } catch (error) {
      if (originalMoved) {
        try {
          await rename(backupPath, filePath);
          logger.warn(`Restored ${filePath} from ${backupPath}.`);
        } catch (restoreError) {
          throw new AggregateError(
            [error, restoreError],
            `Failed to replace ${filePath}; the original remains at ${backupPath}.`,
            { cause: error },
          );
        }
      }
      throw error;
    }

    if (originalMoved) {
      logger.debug(`Moved ${filePath} to ${backupPath}.`);
    }
    logger.debug(`Atomically replaced ${filePath}.`);
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

async function writeAtomically(filePath: string, content: string) {
  const temporaryPath = await writeTemporaryFile(filePath, content);

  try {
    await rename(temporaryPath, filePath);
    logger.debug(`Atomically replaced ${filePath}.`);
  } catch (error) {
    logger.error(`Failed to atomically write ${filePath}: ${error}`);
    throw error;
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

async function writeTemporaryFile(filePath: string, content: string) {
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
    return temporaryPath;
  } catch (error) {
    logger.error(`Failed to stage file ${filePath}: ${error}`);
    throw error;
  } finally {
    try {
      await temporaryFile?.close();
    } finally {
      if (temporaryFile) {
        await rm(temporaryPath, { force: true });
      }
    }
  }
}

export async function readFile(...paths: string[]) {
  const filePath = pathInDataDirectory(...paths);
  try {
    const content = await readTextFile(filePath, "utf8");
    logger.debug(`Retrieving file ${filePath}.`);
    return content;
  } catch (error) {
    if (isNotFoundError(error)) {
      logger.error(`File not found: ${filePath}`);
      throw new Error(`File ${filePath} does not exist.`, { cause: error });
    }
    throw error;
  }
}

export async function fileExists(...paths: string[]) {
  const filePath = pathInDataDirectory(...paths);
  try {
    await stat(filePath);
    logger.debug(`File ${filePath} exists.`);
    return true;
  } catch (error) {
    if (isNotFoundError(error)) {
      logger.debug(`File ${filePath} does not exist.`);
      return false;
    }
    throw error;
  }
}

function isNotFoundError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export async function ls(...paths: string[]) {
  return await readdir(pathInDataDirectory(...paths));
}
