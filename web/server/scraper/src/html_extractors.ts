import * as cheerio from "cheerio";
import { getLogger } from "./utils/logger.ts";

const logger = getLogger("extractors");

/**
 * Extracts anchor URLs from HTML within a selected element.
 *
 * @param html HTML from which to extract links.
 * @param restrictToElement HTML element in which to search for links.
 * @returns List of URLs.
 */
export function extractLinks(html: string, restrictToElement = "body") {
  const $ = cheerio.load(html);
  const links = $(restrictToElement)
    .find("a")
    .toArray()
    .map((link) => link.attribs["href"] ?? "")
    .filter((link) => link);
  logger.debug(`Extracted ${links.length} link(s) from "${restrictToElement}".`);
  return links;
}

/**
 * Keeps selected HTML elements and removes unwanted elements first.
 */
export function reduceToText(
  html: string,
  keep = "p, h1, h2, h3, h4, h5, h6",
  remove = "script, iframe, img",
) {
  const $ = cheerio.load(html);
  $(remove).remove();
  const content = $(keep)
    .map((_, element) => $.html(element))
    .get()
    .join("\n");
  return `<html>${content}</html>`;
}
