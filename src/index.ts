import puppeteer, { Page } from 'puppeteer';
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';

const loadHtml = async (
    file: string,
    page: Page,
    url: string,
): Promise<string> => {
    if (fs.existsSync(file)) {
        return fs.readFileSync(file, 'utf8');
    }

    await page.goto('https://cyberpunk.fandom.com' + url, { waitUntil: 'load' });

    const timeout = 2000 * Math.random();

    await new Promise(r => setTimeout(r, 2000 + timeout));
        
    const html = await page.content();

    fs.writeFileSync(file, html, 'utf8');

    return html;
};

(async (): Promise<void> => {
    const varDir = path.join(__dirname, '..', 'var');
    if (!fs.existsSync(varDir)) {
        fs.mkdirSync(varDir, { recursive: true });
    }

    const browser = await puppeteer.launch();
    const page = await browser.newPage();

    const rootHtmlFile = path.join(varDir, 'rootHtml.html');
    const rootHtml = await loadHtml(rootHtmlFile, page, '/wiki/Category:Cyberpunk_2077_Iconic_weapons');

    const $ = cheerio.load(rootHtml);
    const rootHrefs = $('.category-page__members a')
        .toArray()
        .map(anchor => $(anchor).attr('href'))
        .filter(Boolean) as Array<string>;

    for (const rootHref of new Set([rootHrefs[0]])) {
        const name = rootHref
            .replace(/^\/+/, '')
            .replace(/[\/\\:*?"<>|]/g, '_');
    
        const htmlFile = path.join(varDir, `${name}.html`);

        try {
            const html = await loadHtml(htmlFile, page, rootHref);
        } catch (error) {
            console.error(`Error loading ${rootHref}:`, error);

            continue;
        }

        const $ = cheerio.load(rootHtml);
        const hrefs = $('a')
            .toArray()
            .map(anchor => $(anchor).attr('href'))
            .filter(Boolean) as Array<string>;
        console.debug(new Set(hrefs));
    }

    await browser.close();
})();
