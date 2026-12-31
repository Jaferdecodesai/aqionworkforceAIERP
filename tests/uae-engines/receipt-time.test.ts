import { describe, expect, it } from 'vitest'
import { TRANSFER_REQUEST_GST, receiptAfterRequest } from '../../src/config/demoClock'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'

describe('transfer receipt time', () => {
  it('places the GST receipt after the 11:30:14 request', async () => {
    const receipt = receiptAfterRequest(TRANSFER_REQUEST_GST)
    expect(receipt > '11:30:14 GST').toBe(true)
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const approved = await repo.approveTransfer({ role: 'Super Admin', userId: 'admin', employeeId: null }, 'TR-1042')
    expect(approved.receipt_at).toBe(receipt)
    expect((approved.receipt_at ?? '') > '11:30:14 GST').toBe(true)
  })
})
