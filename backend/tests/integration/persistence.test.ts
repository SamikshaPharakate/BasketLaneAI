import { describe, it, expect } from 'vitest';
import { disconnectDatabase, connectDatabase } from '../../src/config/database.js';
import { Order } from '../../src/models/Order.js';
import { registerHooks } from '../helpers.js';

registerHooks();

describe('data persistence across reconnect', () => {
  it('order survives disconnect + reconnect', async () => {
    const order = await Order.create({
      orderNumber: 'ORD-PERSIST',
      customerName: 'Persist',
      customerEmail: 'p@p.dev',
      customerPhone: '1',
      shippingAddress: 'addr',
      items: [{ sku: 'S', name: 'I', quantity: 1, unitPrice: 9.99, category: 'C' }],
      totalAmount: 9.99,
    });
    const id = order._id;

    // Simulate server restart: drop the connection and reconnect
    await disconnectDatabase();
    await connectDatabase();

    const found = await Order.findById(id).lean();
    expect(found).toBeTruthy();
    expect(found!.orderNumber).toBe('ORD-PERSIST');
    expect(found!.orderId).toBe('ORD-PERSIST'); // spec mirror field
    expect(found!.deliveryAddress).toBe('addr');
  });
});
