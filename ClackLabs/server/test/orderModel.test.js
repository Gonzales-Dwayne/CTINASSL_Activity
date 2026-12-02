const test = require('node:test')
const assert = require('node:assert/strict')
const { checkoutTotals, validateCheckoutContact, orderLookup } = require('../models/orderModel')

test('checkout totals apply configured shipping, free threshold, and tax', () => {
  const settings = { taxRate: 0.1, shippingMethods: { standard: { label: 'Standard', priceCents: 5000, freeThresholdCents: 100000 } } }
  assert.deepEqual(checkoutTotals(50000, 'standard', settings), {
    subtotalCents: 50000, shippingCents: 5000, taxCents: 5000, totalCents: 60000,
    shippingMethod: 'standard', shippingLabel: 'Standard', taxRate: 0.1,
  })
  assert.equal(checkoutTotals(100000, 'standard', settings).shippingCents, 0)
})

test('checkout rejects invalid email and incomplete delivery address', () => {
  assert.throws(() => validateCheckoutContact({ contactEmail: 'nope', shippingAddress: {} }), /valid contact email/)
  assert.throws(() => validateCheckoutContact({ contactEmail: 'shop@example.com', shippingAddress: {} }), /shipping address/)
})

test('order lookup supports order number and Mongo object id', () => {
  const lookup = orderLookup('CL-1001')
  assert.equal(lookup.$or[0].orderNumber, 'CL-1001')
  assert.equal(lookup.$or.length, 2)
  assert.equal(orderLookup('507f1f77bcf86cd799439011').$or.length, 3)
})
