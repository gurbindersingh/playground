import { getConfigs } from "../configs/twi-scraper.ts";
import {
  createSubPageConfigs,
  extractNewLinks,
  saveNewLinks,
} from "./links.ts";
import { cleanUpPages } from "./page_cleanup.ts";
import { scrapePages } from "./page_scraper.ts";
import type { ScraperConfig } from "./types.ts";
import { readFile } from "./utils/file_util.ts";
import { getLogger } from "./utils/logger.ts";

const logger = getLogger("twi_scraper");

/**
 * Entry point for the scraper.
 * Workflow:
 * 1. Scrape the start page(s).
 * 2. Extract all links (href attributes) from them.
 * 3. Keep only those that have not been scraped yet and remove those pointing
 *    to different sites.
 * 4. Scrape pages referenced by those links.
 * 5. Clean up pages.
 */
async function main() {
  const isMock = process.env.IS_MOCK?.toLowerCase() !== "false";
  const configs = getConfigs();
  logger.info(`Starting scraper in ${isMock ? "mock" : "live"} mode.`);
  logger.debug(`Fetching ${configs.startPages.length} start page(s).`);

  if (isMock) {
    await runMocked(configs);
  } else {
    await runLive(configs);
  }
}

async function runMocked(configs: ScraperConfig) {
  // Read the already scraped start page from the file system
  const startPagesHtml = await Promise.all(
    configs.startPages.map((page) =>
      readFile(configs.dataDirectory, page.saveTo),
    ),
  );
  const newLinks: string[] = (
    await Promise.all(
      startPagesHtml.map((page) => extractNewLinks(page, configs)),
    )
  ).flatMap((links) => links);
  logger.info(`Found ${newLinks.length} new link(s) to scrape.`);

  const newPagesConfigs = await createSubPageConfigs(newLinks, configs);
  logger.debug(`Reading ${newPagesConfigs.length} mock page(s).`);
  await Promise.all(newPagesConfigs.map((conf) => readFile(conf.saveTo)));

  await cleanUpPages(
    newPagesConfigs
      .map((conf) => conf.saveTo)
      .sort((a, b) => a.localeCompare(b)),
    configs,
  );
  await saveNewLinks(newPagesConfigs, configs);
}

async function runLive(configs: ScraperConfig) {
  const startPagesHtml = await scrapePages(
    configs.startPages,
    configs.dataDirectory,
  );
  const newLinks: string[] = (
    await Promise.all(
      startPagesHtml.map((page) => extractNewLinks(page, configs)),
    )
  ).flatMap((links) => links);
  logger.info(`Found ${newLinks.length} new link(s) to scrape.`);

  const newPagesConfigs = await createSubPageConfigs(newLinks, configs);
  logger.debug(`Scraping ${newPagesConfigs.length} page(s).`);
  await scrapePages(newPagesConfigs, configs.dataDirectory);

  await cleanUpPages(
    newPagesConfigs
      .map((conf) => conf.saveTo)
      .sort((a, b) => a.localeCompare(b)),
    configs,
  );
  await saveNewLinks(newPagesConfigs, configs);
}

main().then(() => logger.info("Done."));
