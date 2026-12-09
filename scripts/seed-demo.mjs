#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Akshay Rao
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Create demo projects and bills for trying the app out and for screenshots.
// Usage: NC_PASS=... node scripts/seed-demo.mjs <nextcloud url> <user> [alice user id]
// The optional user id makes "Alice" a member with a Nextcloud account.
// Projects demo-flat, demo-ski, demo-nyc, demo-london and demo-old are deleted and created again on every run.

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
	// In every project the other members' balances point the opposite way to mine, so each amount the
	// plugin shows really is between me and that person (see "What counts" in the README).
	{
		id: 'demo-flat', name: 'Flat share', currency: 'EUR',
		members: ['Alice', 'Bob'],
		bills: [
			['Electricity', 'me', 120.00, '*', 20, 'Bill', 'Transfer'],
			['Internet', 'me', 45.00, '*', 18, 'Bill', 'Transfer'],
			['Groceries', 'Alice', 62.10, '*', 16, 'Grocery', 'Cash'],
			['Groceries', 'Bob', 48.30, '*', 12, 'Grocery', 'Credit card'],
			['Groceries', 'me', 71.40, '*', 6, 'Grocery', 'Credit card'],
			['Cleaning supplies', 'Alice', 23.50, '*', 3, 'Shopping', 'Cash'],
		],
	},
	{
		id: 'demo-ski', name: 'Ski trip', currency: 'EUR',
		members: ['Bob', 'Clara', 'Dan'],
		bills: [
			['Chalet', 'Dan', 640.00, '*', 41, 'Accommodation', 'Transfer'],
			['Ski passes', 'Bob', 336.00, '*', 40, 'Sport', 'Credit card'],
			['Fuel', 'Bob', 78.40, '*', 40, 'Transport', 'Credit card'],
			['Ski rental', 'Clara', 260.00, '*', 40, 'Sport', 'Credit card'],
			['Fondue dinner', 'Clara', 184.00, '*', 39, 'Restaurant', 'Cash'],
			['Après-ski', 'me', 60.00, '*', 38, 'Bar/Party', 'Cash'],
		],
	},
	{
		id: 'demo-nyc', name: 'New York', currency: 'USD',
		members: ['Bob'],
		bills: [
			['Hotel', 'Bob', 890.00, '*', 60, 'Accommodation', 'Credit card'],
			['Broadway tickets', 'me', 240.00, '*', 58, 'Excursion/Culture', 'Online service'],
			['Dinner', 'Bob', 112.00, '*', 57, 'Restaurant', 'Credit card'],
			['Yellow cab', 'me', 38.00, '*', 57, 'Transport', 'Cash'],
		],
	},
	{
		id: 'demo-london', name: 'London weekend', currency: 'GBP',
		members: ['Alice', 'Clara'],
		bills: [
			['Train tickets', 'me', 186.00, '*', 30, 'Transport', 'Online service'],
			['Hotel', 'me', 340.00, '*', 30, 'Accommodation', 'Credit card'],
			['Pub dinner', 'Clara', 96.00, '*', 29, 'Restaurant', 'Credit card'],
			['Museum shop', 'Alice', 42.00, '*', 29, 'Shopping', 'Cash'],
		],
	},
	{
		// archived, so the cross-project view must leave it out
		id: 'demo-old', name: 'Last year (archived)', currency: 'EUR', archived: true,
		members: ['Bob'],
		bills: [['Camping', 'Bob', 300.00, '*', 300, 'Accommodation', 'Cash']],
	},
]

const me = (await (await fetch(`${url}/ocs/v2.php/cloud/user?format=json`, { headers: { Authorization: auth, 'OCS-APIRequest': 'true' } })).json()).ocs.data
const myName = me['display-name'] || user

const existing = new Set((await ocs('GET', '/projects')).map(p => p.id))
for (const p of PROJECTS) {
	if (existing.has(p.id)) { await ocs('DELETE', `/projects/${p.id}`) }
	await ocs('POST', '/projects', { id: p.id, name: p.name })
	await ocs('PUT', `/projects/${p.id}`, { currencyName: p.currency })

	let members = await ocs('GET', `/projects/${p.id}/members`)
	if (!members.some(m => m.userid === user)) { await ocs('POST', `/projects/${p.id}/members`, { name: myName, userId: user }) }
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
