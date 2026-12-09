/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-FileCopyrightText: 2026 Akshay Rao
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Ported from the Cospend fork's tests/php/service/CrossProjectServiceTest.php, plus the cases
// that moved from the server to the browser with the plugin.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { computeCrossProjectBalances, getPersonKey, isArchived } from '../src/balances.js'
import { buildSettlementBill, createSettlementBills, splitSettlement, CATEGORY_REIMBURSEMENT } from '../src/settle.js'
import { normalizeCurrency } from '../src/currency.js'

const t = (app, text, vars) => text.replace(/{(\w+)}/g, (_, k) => vars?.[k] ?? '')

function project(id, { currency = 'EUR', archived = null, federated = false, balance = {} } = {}) {
	return { id, name: 'Name ' + id, currencyname: currency, archived_ts: archived, federated, balance }
}

function member(id, name, userid = null, activated = true) {
	return { id, name, userid, activated }
}

// me (1), target user2 (2), disabled user3 (3)
function context() {
	const members = (pid) => ({
		1: member(1, 'Current User', 'user1'),
		2: member(2, 'Target User', 'user2'),
		3: member(3, 'Disabled User', 'user3', false),
	})
	return {
		projects: {
			active: project('active', { balance: { 1: -50, 2: 50, 3: 10 } }),
			archived: project('archived', { archived: 1700000000, balance: { 1: -50, 2: 50 } }),
			beingunarchived: project('beingunarchived', { archived: -1, balance: { 1: 5, 2: -5 } }),
			fed: project('fed', { federated: true, balance: { 1: -7, 2: 7 } }),
			usd: project('usd', { currency: 'USD', balance: { 1: 3, 2: -3 } }),
			nocur: project('nocur', { currency: '', balance: { 1: 1, 2: -1 } }),
		},
		members: {
			active: members(),
			archived: members(),
			beingunarchived: members(),
			fed: members(),
			usd: members(),
			nocur: members(),
		},
	}
}

test('no projects gives empty results', () => {
	assert.deepEqual(computeCrossProjectBalances({ projects: {}, members: {} }, 'user1', 'No currency'),
		{ currencyTotals: [], personBalances: [], summary: {} })
})

test('archived projects, federated projects and disabled members are left out', () => {
	const result = computeCrossProjectBalances(context(), 'user1', 'No currency')
	const keys = result.personBalances.map(p => p.personKey)
	assert.deepEqual(keys, ['user=user2'])
	const projectIds = result.personBalances[0].projects.map(p => p.projectId).sort()
	assert.deepEqual(projectIds, ['active', 'beingunarchived', 'nocur', 'usd'])
})

test('balances are summed per currency, and a project without currency gets the label', () => {
	const result = computeCrossProjectBalances(context(), 'user1', 'No currency')
	const person = result.personBalances[0]
	assert.equal(person.currencyBalances.EUR.totalBalance, 45)
	assert.equal(person.currencyBalances.USD.totalBalance, -3)
	assert.equal(person.currencyBalances['No currency'].totalBalance, -1)
	const eur = result.currencyTotals.find(c => c.currency === 'EUR')
	assert.deepEqual(eur, { currency: 'EUR', totalOwed: 50, totalOwedTo: 5, netBalance: -45 })
	assert.deepEqual(result.summary.EUR.owed, [{ member: person.member, amount: 45 }])
	assert.deepEqual(result.summary.USD.owedTo, [{ member: person.member, amount: 3 }])
})

test('a project the user is not a member of is skipped but its currency still gets a total', () => {
	const ctx = { projects: { other: project('other', { currency: 'CHF', balance: { 9: 4 } }) }, members: { other: { 9: member(9, 'Someone') } } }
	const result = computeCrossProjectBalances(ctx, 'user1', 'No currency')
	assert.deepEqual(result.personBalances, [])
	assert.deepEqual(result.currencyTotals, [{ currency: 'CHF', totalOwed: 0, totalOwedTo: 0, netBalance: 0 }])
})

test('members without an account are matched across projects by name', () => {
	const ctx = {
		projects: { a: project('a', { balance: { 1: -2, 5: 2 } }), b: project('b', { balance: { 1: -3, 8: 3 } }) },
		members: {
			a: { 1: member(1, 'Me', 'user1'), 5: member(5, 'Bob Smith') },
			b: { 1: member(1, 'Me', 'user1'), 8: member(8, ' bob smith') },
		},
	}
	const result = computeCrossProjectBalances(ctx, 'user1', 'No currency')
	assert.equal(result.personBalances.length, 1)
	assert.equal(result.personBalances[0].personKey, 'name=bob-smith')
	assert.equal(result.personBalances[0].currencyBalances.EUR.totalBalance, 5)
})

test('balances within 0.01 are ignored', () => {
	const ctx = { projects: { a: project('a', { balance: { 1: 0, 2: 0.01 } }) }, members: { a: { 1: member(1, 'Me', 'user1'), 2: member(2, 'X', 'x') } } }
	assert.deepEqual(computeCrossProjectBalances(ctx, 'user1', 'No currency').personBalances, [])
})

test('person keys and archive states', () => {
	assert.equal(getPersonKey({ userid: 'alice', name: 'A' }), 'user=alice')
	assert.equal(getPersonKey({ userid: '', name: ' Bob  Smith ' }), 'name=bob--smith')
	assert.equal(isArchived({ archived_ts: null }), false)
	assert.equal(isArchived({ archived_ts: -1 }), false)
	assert.equal(isArchived({ archived_ts: 0 }), true)
	assert.equal(isArchived({ archived_ts: 1700000000 }), true)
})

const members = [member(1, 'Me', 'user1'), member(2, 'Target User', 'user2'), member(7, 'Carol')]

test('a payment is a bill from me to the other person', () => {
	const bill = buildSettlementBill(members, {
		currentUserId: 'user1', target: { userid: 'user2', name: 'Target User' }, isPayment: true, now: 1000,
		entry: { billAmount: 12.34, paymentModeId: 4, comment: '  thanks ' },
	})
	assert.deepEqual(bill, {
		what: 'Me -> Target User', amount: 12.34, payer_id: 1, owerIds: [2], timestamp: 1000,
		categoryid: CATEGORY_REIMBURSEMENT, repeat: 'n', paymentmodeid: 4, comment: 'thanks',
	})
})

test('a receipt is a bill from the other person to me, matched by name when there is no account', () => {
	const bill = buildSettlementBill(members, {
		currentUserId: 'user1', target: { userid: null, name: 'Carol' }, isPayment: false, now: 1000,
		entry: { billAmount: 4.56, timestamp: 500 },
	})
	assert.equal(bill.what, 'Carol -> Me')
	assert.equal(bill.payer_id, 7)
	assert.deepEqual(bill.owerIds, [1])
	assert.equal(bill.timestamp, 500)
	assert.equal('paymentmodeid' in bill, false)
	assert.equal('comment' in bill, false)
})

test('no bill when either side is not a member of the project', () => {
	const args = { currentUserId: 'user1', target: { userid: 'nobody', name: 'Nobody' }, isPayment: true, now: 1, entry: { billAmount: 1 } }
	assert.equal(buildSettlementBill(members, args), null)
	assert.equal(buildSettlementBill(members, { ...args, currentUserId: 'stranger', target: { userid: 'user2', name: 'Target User' } }), null)
})

function fakeEmit(outcomes) {
	const calls = []
	const emitFn = (event, payload) => {
		calls.push({ event, payload })
		const ok = outcomes[payload.projectId] ?? true
		setTimeout(() => payload.onDone(ok ? { ok: true, projectId: payload.projectId, billId: calls.length } : { ok: false, projectId: payload.projectId, error: 'boom' }), 0)
	}
	return { calls, emitFn }
}

const settleContext = {
	members: {
		s1: { 1: member(1, 'Me', 'user1'), 2: member(2, 'Target User', 'user2') },
		s2: { 1: member(1, 'Me', 'user1'), 2: member(2, 'Target User', 'user2') },
		s3: { 1: member(1, 'Me', 'user1') },
	},
}
const settlement = (breakdown) => ({ currentUserId: 'user1', target: { userid: 'user2', name: 'Target User' }, isPayment: true, projectBreakdown: breakdown })

test('creates one bill per project, skipping tiny amounts and projects without the other person', async () => {
	const { calls, emitFn } = fakeEmit({})
	const result = await createSettlementBills(settleContext, settlement([
		{ projectId: 's1', billAmount: 12.34 },
		{ projectId: 's2', billAmount: 4.56 },
		{ projectId: 's3', billAmount: 9 },
		{ projectId: 's1', billAmount: 0.001 },
	]), emitFn, t)
	assert.deepEqual(result, { created: ['s1', 's2'], skipped: ['s3'], failed: null })
	assert.deepEqual(calls.map(c => [c.event, c.payload.projectId, c.payload.bill.amount]),
		[['cospend:create-bill', 's1', 12.34], ['cospend:create-bill', 's2', 4.56]])
})

test('stops at the first failure and reports what was already created', async () => {
	const { calls, emitFn } = fakeEmit({ s2: false })
	const result = await createSettlementBills({ members: { ...settleContext.members, s4: settleContext.members.s1 } }, settlement([
		{ projectId: 's1', billAmount: 1 },
		{ projectId: 's2', billAmount: 1 },
		{ projectId: 's4', billAmount: 1 },
	]), emitFn, t)
	assert.deepEqual(result, { created: ['s1'], skipped: [], failed: { projectId: 's2', error: 'boom' } })
	assert.equal(calls.length, 2)
})

test('a comment over 300 characters stops the settlement before any bill is created', async () => {
	const { calls, emitFn } = fakeEmit({})
	const result = await createSettlementBills(settleContext, settlement([
		{ projectId: 's1', billAmount: 1 },
		{ projectId: 's2', billAmount: 1, comment: 'x'.repeat(301) },
	]), emitFn, t)
	assert.equal(calls.length, 0)
	assert.equal(result.failed.projectId, 's2')
})

test('a project can override the direction of the settlement', async () => {
	const { calls, emitFn } = fakeEmit({})
	await createSettlementBills(settleContext, settlement([
		{ projectId: 's1', billAmount: 5, isPayment: false },
		{ projectId: 's2', billAmount: 3 },
	]), emitFn, t)
	assert.deepEqual(calls.map(c => [c.payload.projectId, c.payload.bill.payer_id, c.payload.bill.owerIds]),
		[['s1', 2, [1]], ['s2', 1, [2]]])
})

// Bob owes me 75.13 in one project and I owe him 24.80 in another: he owes me 50.33 in total
const mixed = [
	{ projectId: 'flat', projectName: 'Flat', balance: -75.13 },
	{ projectId: 'ski', projectName: 'Ski', balance: 24.80 },
	{ projectId: 'tiny', projectName: 'Tiny', balance: 0.005 },
]
const amounts = (split) => split.map(p => [p.id, p.amount, p.isPayment])

test('a full settlement clears every project in its own direction', () => {
	assert.deepEqual(amounts(splitSettlement(mixed, -50.33)), [['flat', 75.13, false], ['ski', 24.80, true]])
})

test('a partial settlement only touches projects running the same way as the total', () => {
	assert.deepEqual(amounts(splitSettlement(mixed, -50.33, 30)), [['flat', 30, false]])
})

test('a partial settlement is split by balance in whole numbers, the last project takes the rest', () => {
	const sameWay = [
		{ projectId: 'a', projectName: 'A', balance: 60 },
		{ projectId: 'b', projectName: 'B', balance: 40 },
	]
	assert.deepEqual(amounts(splitSettlement(sameWay, 100, 50.33)), [['a', 30, true], ['b', 20.33, true]])
	assert.deepEqual(amounts(splitSettlement(sameWay, 100, 100)), [['a', 60, true], ['b', 40, true]])
})

test('currency names that can only mean one currency become its code', () => {
	for (const name of ['EUR', 'eur', ' EUR ', 'Euro', 'euros', '€']) {
		assert.equal(normalizeCurrency(name, ['en']), 'EUR', name)
	}
	assert.equal(normalizeCurrency('Euro', ['de-AT']), 'EUR')
	assert.equal(normalizeCurrency('US dollars', ['en']), 'USD')
	assert.equal(normalizeCurrency('zł', ['en']), 'PLN')
})

test('names shared by several currencies, and unknown names, are kept as typed', () => {
	for (const name of ['$', '£', '¥', 'kr', 'Monopoly money']) {
		assert.equal(normalizeCurrency(name, ['en']), name)
	}
	assert.equal(normalizeCurrency('  ', ['en']), '')
	assert.equal(normalizeCurrency(null, ['en']), '')
})

test('projects whose currency is written differently are summed as one currency', () => {
	const pair = () => ({ 1: member(1, 'Me', 'user1'), 2: member(2, 'Target User', 'user2') })
	const ctx = {
		projects: {
			a: project('a', { currency: 'EUR', balance: { 1: -10, 2: 10 } }),
			b: project('b', { currency: 'Euro', balance: { 1: -5, 2: 5 } }),
			c: project('c', { currency: '€', balance: { 1: 2, 2: -2 } }),
			d: project('d', { currency: '$', balance: { 1: -1, 2: 1 } }),
		},
		members: { a: pair(), b: pair(), c: pair(), d: pair() },
	}
	const result = computeCrossProjectBalances(ctx, 'user1', 'No currency')
	assert.deepEqual(result.currencyTotals.map(c => c.currency), ['EUR', '$'])
	const person = result.personBalances[0]
	assert.equal(person.currencyBalances.EUR.totalBalance, 13)
	assert.deepEqual(person.currencyBalances.EUR.projects.map(p => p.projectId), ['a', 'b', 'c'])
})
