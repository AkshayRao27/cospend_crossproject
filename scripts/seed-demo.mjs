#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Akshay Rao
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Create demo projects and bills for trying the app out and for screenshots.
// Usage: NC_PASS=... node scripts/seed-demo.mjs <nextcloud url> <user> [alice user id]
// The optional user id makes "Alice" a member with a Nextcloud account.
// Projects demo-flat, demo-ski, demo-nyc and demo-old are deleted and created again on every run.

import { Buffer } from 'node:buffer'
import process from 'node:process'

const [url, user, aliceUid] = process.argv.slice(2)
const pass = process.env.NC_PASS
if (!url || !user || !pass) {
	console.error('Usage: NC_PASS=... node scripts/seed-demo.mjs <nextcloud url> <user> [alice user id]')
	process.exit(1)
}
const auth = 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64')

async function ocs(method, path, body) {
	const r = await fetch(`${url}/ocs/v2.php/apps/cospend/api/v1${path}?format=json`, {
		method,
		headers: { Authorization: auth, 'OCS-APIRequest': 'true', 'Content-Type': 'application/json', Accept: 'application/json' },
		body: body ? JSON.stringify(body) : undefined,
	})
	const j = await r.json().catch(() => null)
	if (!r.ok) { throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(j)?.slice(0, 200)}`) }
	return j.ocs.data
}

const DAY = 86400
const now = Math.floor(Date.now() / 1000)

const PROJECTS = [
	{
		id: 'demo-flat', name: 'Flat share', currency: 'EUR',
		members: ['Alice', 'Bob', 'Clara'],
		bills: [
			['Groceries', 'Bob', 86.40, '*', 24, 'Grocery', 'Credit card'],
			['Electricity', 'me', 120.00, '*', 20, 'Bill', 'Transfer'],
			['Internet', 'Clara', 45.00, '*', 18, 'Bill', 'Transfer'],
			['Groceries', 'Alice', 62.10, '*', 12, 'Grocery', 'Cash'],
			['Cleaning supplies', 'Bob', 23.50, '*', 8, 'Shopping', 'Cash'],
			['Pizza night', 'Bob', 54.00, ['me', 'Bob', 'Clara'], 3, 'Restaurant', 'Credit card'],
		],
	},
	{
		id: 'demo-ski', name: 'Ski trip', currency: 'EUR',
		members: ['Bob', 'Clara', 'Dan'],
		bills: [
			['Fuel', 'Bob', 78.40, '*', 41, 'Transport', 'Credit card'],
			['Chalet', 'Dan', 640.00, '*', 40, 'Accommodation', 'Transfer'],
			['Ski passes', 'me', 312.00, '*', 39, 'Sport', 'Credit card'],
			['Fondue dinner', 'Clara', 136.00, '*', 38, 'Restaurant', 'Cash'],
			['Après-ski', 'Bob', 48.00, ['me', 'Bob', 'Dan'], 38, 'Bar/Party', 'Cash'],
		],
	},
	{
		id: 'demo-nyc', name: 'New York', currency: 'USD',
		members: ['Bob'],
		bills: [
			['Hotel', 'Bob', 890.00, '*', 60, 'Accommodation', 'Credit card'],
			['Broadway tickets', 'me', 240.00, '*', 58, 'Excursion/Culture', 'Online service'],
			['Dinner', 'Bob', 112.00, '*', 57, 'Restaurant', 'Credit card'],
		],
	},
	{
		// archived, so the cross-project view must leave it out
		id: 'demo-old', name: 'Last year (archived)', currency: 'EUR', archived: true,
		members: ['Bob'],
		bills: [['Camping', 'Bob', 300.00, '*', 300, 'Accommodation', 'Cash']],
	},
]

const existing = new Set((await ocs('GET', '/projects')).map(p => p.id))
for (const p of PROJECTS) {
	if (existing.has(p.id)) { await ocs('DELETE', `/projects/${p.id}`) }
	await ocs('POST', '/projects', { id: p.id, name: p.name })
	await ocs('PUT', `/projects/${p.id}`, { currencyName: p.currency })

	let members = await ocs('GET', `/projects/${p.id}/members`)
	if (!members.some(m => m.userid === user)) { await ocs('POST', `/projects/${p.id}/members`, { name: user, userId: user }) }
	for (const name of p.members) {
		await ocs('POST', `/projects/${p.id}/members`, name === 'Alice' && aliceUid ? { name, userId: aliceUid } : { name })
	}
	members = await ocs('GET', `/projects/${p.id}/members`)
	const id = (name) => (name === 'me' ? members.find(m => m.userid === user) : members.find(m => m.name === name)).id
	const all = ['me', ...p.members]

	const info = await ocs('GET', `/projects/${p.id}`)
	const categoryId = (name) => Object.values(info.categories ?? {}).find(c => c.name === name)?.id ?? 0
	const paymentModeId = (name) => Object.values(info.paymentmodes ?? {}).find(m => m.name === name)?.id ?? 0

	for (const [what, payer, amount, owers, daysAgo, category, paymentMode] of p.bills) {
		await ocs('POST', `/projects/${p.id}/bills`, {
			what,
			payer: id(payer),
			payedFor: (owers === '*' ? all : owers).map(id).join(','),
			amount,
			timestamp: now - daysAgo * DAY,
			categoryId: categoryId(category),
			paymentModeId: paymentModeId(paymentMode),
			repeat: 'n',
		})
	}
	if (p.archived) { await ocs('PUT', `/projects/${p.id}`, { archivedTs: now }) }

	const balances = (await ocs('GET', `/projects/${p.id}`)).balance
	const line = members.map(m => `${m.userid === user ? 'me' : m.name} ${balances[m.id]?.toFixed(2)}`).join(', ')
	console.log(`${p.name} (${p.currency}${p.archived ? ', archived' : ''}): ${line}`)
}
