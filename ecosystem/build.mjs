import { readFile, writeFile } from 'node:fs/promises';
import { products, services, educationLauncher, productLauncher } from './registry.mjs';

const href = educationLauncher(process.env.PORTAL_ORIGIN || 'http://localhost', process.env.EDUCATION_ORIGIN || 'https://www.sheethole.net');
const links = {cheat:href, onda:productLauncher('onda',process.env.ONDA_LAUNCH_ORIGIN), abyss:productLauncher('abyss',process.env.ABYSS_LAUNCH_ORIGIN)};
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const cards = products.map(product => `<details class="product ${product.id}"><summary><span class="symbol" aria-hidden="true">${{onda:'↗',cheat:'◇',abyss:'✧'}[product.id]}</span><span><b>${escape(product.name)}</b><small>${escape(product.role)}</small></span></summary><div class="body"><strong>${escape(links[product.id] && product.id !== 'cheat' ? 'Available' : product.status)}</strong><p>${escape(product.description)}</p>${links[product.id] ? '<a href="' + links[product.id] + '">Open ' + escape(product.name) + ' ↗</a>' : ''}</div></details>`).join('\n');
const directory = services.map(([name, description]) => `<details><summary>${name}</summary><p>${escape(description)}</p></details>`).join('\n');
const template = await readFile(new URL('./template.html', import.meta.url), 'utf8');
await writeFile(new URL('./index.html', import.meta.url), template.replace('<!--products-->', cards).replace('<!--services-->', directory));
