#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Akshay Rao
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Seed the demo data, then capture the README and app store images into screenshots/.
// Usage: NC_PASS=... PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs \
//          node scripts/screenshots.mjs <nextcloud url> <user> [alice user id]
// Playwright is not a dependency of this app: point PLAYWRIGHT at any install of it. ffmpeg makes the GIF.
// The GIF records a real settlement, and the script then checks Bob's EUR projects both ended at zero.

import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'

const [url, user, aliceUid] = process.argv.slice(2)
const pass = process.env.NC_PASS
if (!url || !user || !pass || !process.env.PLAYWRIGHT) {
	console.error('Usage: NC_PASS=... PLAYWRIGHT=.../playwright/index.mjs node scripts/screenshots.mjs <nextcloud url> <user> [alice user id]')
	process.exit(1)
}
const { chromium } = await import(process.env.PLAYWRIGHT)
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const OUT = path.join(root, 'screenshots')
fs.mkdirSync(OUT, { recursive: true })

const seed = () => execFileSync('node', [path.join(root, 'scripts/seed-demo.mjs'), url, user, ...(aliceUid ? [aliceUid] : [])], { stdio: 'inherit', env: process.env })

const auth = 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64')
async function ocs(method, apiPath) {
	const r = await fetch(`${url}/ocs/v2.php/apps/cospend/api/v1${apiPath}?format=json`, { method, headers: { Authorization: auth, 'OCS-APIRequest': 'true', Accept: 'application/json' } })
	if (!r.ok) { throw new Error(`${method} ${apiPath}: ${r.status}`) }
	return (await r.json()).ocs.data
}

const browser = await chromium.launch()
const login = await browser.newContext()
{
	const page = await login.newPage()
	await page.goto(`${url}/login`)
	await page.fill('#user', user)
	await page.fill('#password', pass)
	await page.press('#password', 'Enter')
	await page.waitForLoadState('networkidle')
}
const storageState = await login.storageState()
await login.close()

// a visible pointer, because recorded videos and screenshots show none
const CURSOR = `addEventListener('DOMContentLoaded', () => {
	const c = document.createElement('div')
	c.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(0,0,0,.28);border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.5);transition:transform .12s;left:-50px;top:-50px'
	document.body.appendChild(c)
	addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px' }, true)
	addEventListener('mousedown', () => { c.style.transform = 'scale(.7)' }, true)
	addEventListener('mouseup', () => { c.style.transform = '' }, true)
})`

async function open(viewport, { mobile = false, scale = 2, video = null, cursor = false, summaryFirst = true } = {}) {
	const ctx = await browser.newContext({
		storageState, viewport, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile,
		locale: 'en-US', timezoneId: 'Europe/Vienna',
		...(video ? { recordVideo: { dir: video, size: viewport } } : {}),
	})
	ctx.setDefaultTimeout(10000)
	if (cursor) { await ctx.addInitScript(CURSOR) }
	const page = await ctx.newPage()
	await page.goto(`${url}/apps/cospend/`)
	await page.waitForTimeout(2500)
	await page.evaluate(async (first) => {
		await fetch(window.OC.generateUrl('/apps/cospend/option-values'), {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json', requesttoken: window.OC.requestToken },
			body: JSON.stringify({ options: { showSummaryFirst: first ? '1' : '0', hideProjectsByDefault: '1' } }),
		})
	}, summaryFirst)
	await page.reload()
	await page.waitForTimeout(2500)
	if (!mobile) {
		// widen Cospend's list column so the cards are not squeezed
		const b = await page.locator('.splitpanes__splitter').first().boundingBox()
		if (b) {
			await page.mouse.move(b.x + b.width / 2, b.y + 300)
			await page.mouse.down()
			await page.mouse.move(b.x + 230, b.y + 300, { steps: 8 })
			await page.mouse.up()
		}
	}
	if (mobile && /app-navigation--closed/.test(await page.locator('.app-navigation').first().getAttribute('class'))) {
		await page.getByRole('button', { name: 'Open navigation' }).first().click()
		await page.waitForTimeout(800)
	}
	await page.locator('.app-navigation').getByText('Cross-project balances', { exact: true }).last().click()
	await page.waitForTimeout(2500)
	return { ctx, page }
}

const list = (page) => page.locator('cospend-plugin-crossproject-list').first()
const main = (page) => page.locator('cospend-plugin-crossproject-main').first()
const card = (page, name, scope = list(page)) => scope.locator('.person-card').filter({ has: page.locator('.person-name', { hasText: name }) }).first()
async function glide(page, locator) {
	await locator.scrollIntoViewIfNeeded()
	await page.waitForTimeout(300)
	const b = await locator.boundingBox()
	await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 })
	await page.waitForTimeout(150)
	await page.mouse.down()
	await page.mouse.up()
}
async function pick(page, select, text) {
	await select.click()
	await page.waitForTimeout(400)
	await page.locator('.vs__dropdown-option:visible').filter({ hasText: text }).first().click()
	await page.waitForTimeout(400)
}

seed()

// settlement.png: Bob nets two EUR projects running opposite ways, plus a USD one
{
	const { ctx, page } = await open({ width: 1440, height: 1000 })
	await card(page, 'Bob').getByText(/Show 3 projects/).click()
	await card(page, 'Bob').getByRole('button', { name: /^Settle$/ }).click()
	await page.waitForTimeout(1500)
	await pick(page, main(page).locator('#settlement-currency').locator('xpath=..'), 'EUR')
	await page.mouse.move(5, 500)
	await page.waitForTimeout(600)
	await page.screenshot({ path: `${OUT}/settlement.png` })
	await ctx.close()
}

// details.png: everyone first, and a GBP settlement with Clara with the optional details filled in
{
	const { ctx, page } = await open({ width: 1440, height: 1000 }, { summaryFirst: false })
	await card(page, 'Clara').getByText(/Show 2 projects/).click()
	await card(page, 'Clara').getByRole('button', { name: /^Settle$/ }).click()
	await page.waitForTimeout(1200)
	await pick(page, main(page).locator('#settlement-currency').locator('xpath=..'), 'GBP')
	const row = main(page).locator('.project-preview').first()
	await row.getByRole('button', { name: 'Additional details' }).click()
	await page.waitForTimeout(500)
	await pick(page, row.locator('.optional-field').filter({ hasText: 'Payment mode' }), 'Transfer')
	await row.locator('textarea').fill('London trip, thanks!')
	await page.mouse.move(5, 500)
	await page.waitForTimeout(600)
	await page.screenshot({ path: `${OUT}/details.png` })
	await ctx.close()
}

// phone.png: on a phone the balances take the main pane
{
	const { ctx, page } = await open({ width: 390, height: 844 }, { mobile: true, scale: 3, summaryFirst: false })
	await card(page, 'Bob', main(page)).getByText(/Show 3 projects/).click()
	await page.waitForTimeout(600)
	await page.screenshot({ path: `${OUT}/phone.png` })
	await ctx.close()
}

// settle.gif: the settlement flow, recorded and played back at twice the speed
const writes = []
const videoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xp-video-'))
{
	const t0 = Date.now()
	const { ctx, page } = await open({ width: 1280, height: 860 }, { scale: 1, video: videoDir, cursor: true, summaryFirst: false })
	page.on('response', async r => {
		if (r.request().method() === 'POST' && /\/bills/.test(r.url())) {
			writes.push(`${r.status()} ${r.url().replace(url, '').split('?')[0]} ${r.request().postData()} -> ${(await r.text().catch(() => '')).slice(0, 120)}`)
		}
	})
	await page.mouse.move(900, 500)
	const start = (Date.now() - t0) / 1000
	await page.waitForTimeout(700)
	await glide(page, card(page, 'Bob').getByText(/Show 3 projects/))
	await page.waitForTimeout(900)
	await glide(page, card(page, 'Bob').getByRole('button', { name: /^Settle$/ }))
	await page.waitForTimeout(900)
	// the form opens in whichever of Bob's currencies comes first, so choose EUR on screen
	await glide(page, main(page).locator('#settlement-currency').locator('xpath=..').locator('.vs__dropdown-toggle'))
	await page.waitForTimeout(450)
	await glide(page, page.locator('.vs__dropdown-option:visible').filter({ hasText: 'EUR' }).first())
	await page.waitForTimeout(1100)
	const row = main(page).locator('.project-preview').first()
	await glide(page, row.getByRole('button', { name: 'Additional details' }))
	await page.waitForTimeout(700)
	await glide(page, row.locator('.optional-field').filter({ hasText: 'Payment mode' }).locator('.vs__dropdown-toggle'))
	await page.waitForTimeout(450)
	await glide(page, page.locator('.vs__dropdown-option:visible').filter({ hasText: 'Transfer' }).first())
	await page.waitForTimeout(450)
	await glide(page, row.locator('textarea'))
	await page.keyboard.type('Settled up, thanks!', { delay: 35 })
	await page.waitForTimeout(900)
	await glide(page, main(page).getByRole('button', { name: 'Create settlement' }))
	await page.waitForTimeout(1600)
	await glide(page, main(page).getByRole('button', { name: /Create the settlement as shown/ }))
	await page.waitForTimeout(900)
	await page.mouse.move(950, 650, { steps: 20 })
	await page.waitForTimeout(4500)
	const video = await page.video().path()
	await ctx.close()
	execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start), '-i', video,
		'-vf', 'setpts=PTS/2,fps=12,scale=1100:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
		'-loop', '0', `${OUT}/settle.gif`])
}
fs.rmSync(videoDir, { recursive: true, force: true })
await browser.close()

// the GIF made a real settlement: both EUR projects with Bob must now be at zero
let failed = false
for (const id of ['demo-flat', 'demo-ski']) {
	const p = await ocs('GET', `/projects/${id}`)
	const bob = (await ocs('GET', `/projects/${id}/members`)).find(m => m.name === 'Bob')
	const bal = p.balance[bob.id]
	console.log(`${id}: Bob ${bal.toFixed(2)}`)
	if (Math.abs(bal) > 0.01) { failed = true }
}
if (failed) {
	writes.forEach(w => console.log(w))
	// leave the data as it is, and show where the settlement bills went
	for (const id of ['demo-flat', 'demo-ski', 'demo-nyc', 'demo-london']) {
		const bills = (await ocs('GET', `/projects/${id}/bills`)).bills.filter(b => / -> /.test(b.what))
		console.log(id, JSON.stringify(bills.map(b => [b.what, b.amount])))
	}
} else {
	seed()
}
for (const f of fs.readdirSync(OUT)) { console.log(`${f}  ${(fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0)} KiB`) }
process.exit(failed ? 1 : 0)
