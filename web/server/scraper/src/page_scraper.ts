import { chromium } from "@playwright/test";
import { saveFile } from "./utils/file_util.ts";
import { getLogger } from "./utils/logger.ts";

const logger = getLogger("extractors");

/**
 * Adds a delay.
 *
 * @param min Minimum delay in milliseconds.
 * @param max Maximum delay in milliseconds.
 * @returns A random delay.
 */
function randomDelay(min = 1000, max = 10000) {
  const delay = Math.round(Math.max(min, Math.random() * max));
  logger.debug(`Delay ${delay} ms`);
  return delay;
}

/**
 * Scrapes pages in one browser session and saves their HTML to disk.
 *
 * @param pages Pages to scrape.
 * @param dataDirectory Data directory in which to save the pages.
 * @returns HTML content for successfully scraped pages.
 */
export async function scrapePages(
  pages: { url: string; saveTo: string }[],
  dataDirectory: string,
) {
  logger.info(`Scraping ${pages.length} page(s).`);
  const browser = await chromium.launch();
  logger.debug("Browser launched.");
  const pagesContent: string[] = [];

  try {
    for (const pageConfig of pages) {
      logger.info(`Extracting page ${pageConfig.url}.`);
      const browserPage = await browser.newPage();
      try {
        const startTime = Date.now();
        try {
          await browserPage.goto(pageConfig.url);
        } catch (error) {
          logger.error(`Failed to load ${pageConfig.url}: ${error}`);
          continue;
        }
        logger.debug(`Page loaded in ${Date.now() - startTime} ms.`);

        const content = await browserPage.content();
        logger.debug(`Page content: ${content.length} chars.`);
        await saveFile(content, dataDirectory, pageConfig.saveTo);
        pagesContent.push(content);
      } finally {
        await browserPage.close();
      }
      await new Promise((resolve) => setTimeout(resolve, randomDelay()));
    }
    return pagesContent;
  } finally {
    await browser.close();
    logger.debug("Browser closed.");
  }
}
