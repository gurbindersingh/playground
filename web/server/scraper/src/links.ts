import path from "node:path";
import { extractLinks } from "./html_extractors.ts";
import type { ScraperConfig } from "./types.ts";
import { fileExists, readFile, saveFile } from "./utils/file_util.ts";
import { getLogger } from "./utils/logger.ts";

const logger = getLogger("twi_scraper");

/**
 * Extracts the URLs from all anchor tags on this page. The results only
 * contain URLs that match the current site.
 *
 * @param html HTML page from which to extract the links.
 * @param configs Scraper configs.
 * @returns A list of URLs that have not already been scraped.
 */
export async function extractNewLinks(html: string, configs: ScraperConfig) {
  logger.info("Extracting new links.");
  // Filter out all outgoing links (those that point to other sites) and links
  // that have already been scraped.
  const allLinks = extractLinks(html, configs.links.selector);
  logger.debug(`Found ${allLinks.length} total link(s) in page.`);
  const scrapedLinks = await readSavedLinks(configs);
  const newLinks = allLinks.filter(
    (link) => link.startsWith(configs.siteUrl) && !scrapedLinks.includes(link),
  );
  logger.debug(
    `${newLinks.length} new link(s) after filtering external and already-scraped URLs.`,
  );
  return newLinks;
}

/**
 * Creates the necessary page configs for scraping.
 *
 * @param urls The links for which to create the configs.
 * @param scraperConfigs Scraper configs.
 * @returns A list of page configs.
 */
export async function createSubPageConfigs(
  urls: string[],
  scraperConfigs: ScraperConfig,
) {
  const { siteUrl, dataDirectory, savedPages: files } = scraperConfigs;
  return urls
    .map((url) => ({
      url: url,
      saveTo: url.substring(siteUrl.length).replaceAll("/", "."),
      endsWithSlash: url.endsWith("/"),
    }))
    .map((pageConfig) => ({
      url: pageConfig.url,
      saveTo: pageConfig.endsWithSlash
        ? pageConfig.saveTo.substring(0, pageConfig.saveTo.length - 1)
        : pageConfig.saveTo,
    }))
    .map((config) => ({
      ...config,
      saveTo: `${dataDirectory}/${files.raw}/${config.saveTo}.html`,
    }));
}

export async function saveNewLinks(
  links: { url: string; saveTo: string }[],
  configs: ScraperConfig,
) {
  logger.info(`Saving new links (${links.length} candidate(s)).`);
  const linksToSave: string[] = [];
  for (const link of links) {
    if (
      await fileExists(
        configs.dataDirectory,
        configs.savedPages.cleaned,
        path.basename(link.saveTo),
      )
    ) {
      logger.info(`Adding link ${link.url} to scraped pages.`);
      linksToSave.push(link.url);
    } else {
      logger.warn(`Skipping ${link.url} (cleaned file not found).`);
    }
  }

  if (linksToSave.length > 0) {
    const savedLinks = await readSavedLinks(configs);
    await saveFile(
      JSON.stringify({ links: [...savedLinks, ...linksToSave] }, null, 2) + "\n",
      configs.dataDirectory,
      configs.links.saveTo,
    );
  }
}

async function readSavedLinks(configs: ScraperConfig): Promise<string[]> {
  const { dataDirectory, links } = configs;
  if (await fileExists(dataDirectory, links.saveTo)) {
    const savedData: unknown = JSON.parse(
      await readFile(dataDirectory, links.saveTo),
    );
    let savedLinks: unknown;
    if (Array.isArray(savedData)) {
      savedLinks = savedData;
    } else if (
      typeof savedData === "object" &&
      savedData !== null &&
      "links" in savedData
    ) {
      savedLinks = savedData.links;
    }
    if (
      !Array.isArray(savedLinks) ||
      !savedLinks.every((link) => typeof link === "string")
    ) {
      throw new Error(
        `Expected ${links.saveTo} to contain an object with a links array of URLs.`,
      );
    }
    return savedLinks;
  }

  return [];
}
