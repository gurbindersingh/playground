import path from "node:path";
import { getConfigs } from "../configs/twi-scraper.ts";
import { reduceToText } from "./extractors.ts";
import { readFile, saveFile } from "./utils/file_util.ts";
import { getLogger } from "./utils/logger.ts";

const logger = getLogger("twi_scraper");

export async function cleanUpPages(filePaths: string[], configs: ReturnType<typeof getConfigs>) {
  if (filePaths.length < 1) {
    logger.error("cleanUpPages called with empty array.");
    throw Error("Empty array");
  }
  logger.info(`Cleaning up ${filePaths.length} file(s).`);

  for (const filePath of filePaths) {
    logger.debug(`Cleaning up file ${filePath}`);
    const html = await readFile(
      configs.dataDirectory,
      configs.savedPages.raw,
      path.basename(filePath),
    );

    const cleanedPage = reduceToText(html, configs.textNodes);
    if (cleanedPage === "<html></html>") {
      logger.error(`File ${filePath} did not match any of the selectors`);
      continue;
    }
    if (configs.filters.some((filter) => cleanedPage.includes(filter))) {
      logger.warn(`Skipping ${filePath} (matches exclusion filter).`);
      continue;
    } else
      await saveFile(
        cleanedPage,
        configs.dataDirectory,
        configs.savedPages.cleaned,
        path.basename(filePath),
      );
  }
}
