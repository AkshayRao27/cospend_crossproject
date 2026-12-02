/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-FileCopyrightText: 2026 Akshay Rao
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Port of CospendService::createCrossProjectSettlement() from the Cospend fork (up to 2026.10.x).
// Bills are created through Cospend's own cospend:create-bill action event, so Cospend updates
// its state and balances exactly as for a bill entered by hand.

export const CATEGORY_REIMBURSEMENT = -11
export const MAX_COMMENT_LENGTH = 300

/**
 * Build the bill to create in one project, or null when that project has no matching pair of
 * members (the server-side version skipped those projects too).
 *
 * @param {Array} members the project's members
 * @param {object} args settlement arguments
 * @param {string} args.currentUserId the current user's id
 * @param {object} args.target the person settled with ({ name, userid })
 * @param {boolean} args.isPayment true when the current user pays
 * @param {object} args.entry { billAmount, timestamp?, paymentModeId?, comment? }
 * @param {number} args.now default timestamp, in seconds
 * @return {object|null}
 */
export function buildSettlementBill(members, { currentUserId, target, isPayment, entry, now }) {
	const me = members.find((m) => m.userid === currentUserId)
	const other = members.find((m) => (target.userid && m.userid === target.userid)
		|| (!m.userid && m.name === target.name))
	if (!me || !other) {
		return null
	}
	const payer = isPayment ? me : other
	const ower = isPayment ? other : me
	const bill = {
		what: payer.name + ' -> ' + ower.name,
		amount: entry.billAmount,
		payer_id: payer.id,
		owerIds: [ower.id],
		timestamp: entry.timestamp ?? now,
		categoryid: CATEGORY_REIMBURSEMENT,
		repeat: 'n',
	}
	if (entry.paymentModeId !== undefined && entry.paymentModeId !== null) {
		bill.paymentmodeid = entry.paymentModeId
	}
	const comment = entry.comment?.trim()
	if (comment) {
		bill.comment = comment
	}
	return bill
}

/**
 * Create the settlement bills one project at a time, stopping at the first failure as the
 * server-side version did, and report which projects got a bill.
 *
 * @param {object} context the pluginContext
 * @param {object} settlement { currentUserId, target, isPayment, projectBreakdown }
 * @param {(event: string, payload: object) => void} emitFn the event bus emit function
 * @param {(app: string, text: string, vars?: object) => string} t translation function
 * @return {Promise<{created: Array<string>, skipped: Array<string>, failed: {projectId: string, error: string}|null}>}
 */
export async function createSettlementBills(context, settlement, emitFn, t) {
	const { currentUserId, target, isPayment, projectBreakdown } = settlement
	const now = Math.floor(Date.now() / 1000)
	const created = []
	const skipped = []

	for (const entry of projectBreakdown) {
		if (entry.comment && entry.comment.trim().length > MAX_COMMENT_LENGTH) {
			return {
				created,
				skipped,
				failed: { projectId: entry.projectId, error: t('cospend_crossproject', 'Comment too long (max {max} characters)', { max: MAX_COMMENT_LENGTH }) },
			}
		}
	}

	for (const entry of projectBreakdown) {
		if (!(entry.billAmount >= 0.01)) {
			continue
		}
		const members = Object.values(context.members?.[entry.projectId] ?? {})
		const bill = buildSettlementBill(members, { currentUserId, target, isPayment, entry, now })
		if (!bill) {
			skipped.push(entry.projectId)
			continue
		}
		const result = await new Promise((resolve) => {
			emitFn('cospend:create-bill', { projectId: entry.projectId, bill, onDone: resolve })
		})
		if (!result?.ok) {
			return { created, skipped, failed: { projectId: entry.projectId, error: result?.error ?? '' } }
		}
		created.push(entry.projectId)
	}
	return { created, skipped, failed: null }
}
