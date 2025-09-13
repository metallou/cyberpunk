import fs                from 'fs';
import * as cheerio      from 'cheerio';
import open              from 'open';
import path              from 'path';
import puppeteer, {Browser, Page} from 'puppeteer';

const ROOT_URL = 'https://cyberpunk.fandom.com';

let browser: Browser | null = null;

const openBrowser = async (): Promise<Browser> => {
    if (browser !== null) {
        return browser;
    }

    browser = await puppeteer.launch({headless: false});

    return browser;
};

const closeBrowser = async (): Promise<void> => {
    if (browser === null) {
        return;
    } 
 
    await browser.close();
    browser = null;
};

const loadHtml = async (
    file: string,
    uri: string,
): Promise<string> => {
    if (fs.existsSync(file)) {
        return fs.readFileSync(file, 'utf8');
    }

    const browser = await openBrowser();
    const page = await browser.newPage();

    await page.goto(ROOT_URL + uri, { waitUntil: 'load' });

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

    const resultTxtFile = path.join(varDir, 'result.txt');
    if (!fs.existsSync(resultTxtFile)) {
        fs.writeFileSync(resultTxtFile, '', 'utf8');
    }
    const resultTxt = fs.readFileSync(resultTxtFile, 'utf8');

    const rootHtmlFile = path.join(varDir, 'rootHtml.html');
    const rootHtml = await loadHtml(rootHtmlFile, '/wiki/Category:Cyberpunk_2077_Iconic_weapons');

    const $ = cheerio.load(rootHtml);
    const rootHrefs = $('.category-page__members a')
        .toArray()
        .map(anchor => $(anchor).attr('href'))
        .filter(Boolean) as Array<string>;

    const htmls: Record<string, string> = {};
    for (const rootHref of new Set(rootHrefs)) {
        const name = rootHref
            .replace(/^\/+/, '')
            .replace(/[\/\\:*?"<>|]/g, '_');
    
        const htmlFile = path.join(varDir, `${name}.html`);

        try {
            const html = await loadHtml(htmlFile, rootHref);
            htmls[rootHref] = html;
        } catch (error) {
            console.error(`Error loading ${rootHref}:`, error);
        }
    }

    await closeBrowser();

    const resultHtmlFile = path.join(varDir, 'resultHtml.html');
    let resultHtml = `<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Cyberpunk 2077 Iconic Weapons</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
            table {
                border-collapse: collapse;
                width: 80%;
                margin: 2em auto;
                font-family: Arial, sans-serif;
            }
            th, td {
                border: 1px solid #ccc;
                padding: 0.5em 1em;
                text-align: left;
            }
            th {
                background: #f4f4f4;
            }
            a {
                color: #0074d9;
                text-decoration: none;
            }
            a:hover {
                text-decoration: underline;
            }
        </style>
    </head>
    <body>
        <h1 style="text-align:center;">Cyberpunk 2077 Iconic Weapons</h1>
        <table>
            <thead>
                <tr>
                    <th>URL</th>
                    <th>Content</th>
                </tr>
            </thead>
        <tbody>`;

    for (const [href, html] of Object.entries(htmls)) {
        const $ = cheerio.load(html);
        const ul = $('#Acquisition')
            .parent()
            .next('ul')
            .html()
            ?.replaceAll('href="/wiki/', `target="_blank" href="${ROOT_URL}/wiki/`) ?? '<li>?</li>';

        if (resultTxt.includes(href)) {
            continue;
        }

        resultHtml += `<tr>
    <td>
        <a
            href="${ROOT_URL}${href}"
            target="_blank"
        >${href}</a>
    </td>
    <td>
        <ul>${ul}</ul>
    </td>
</tr>`;
    }

    resultHtml += `</tbody>
        </table>
    </body>
</html>`;

    fs.writeFileSync(resultHtmlFile, resultHtml, 'utf8');

    await open(resultHtmlFile);
})();
