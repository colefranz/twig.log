import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import type { Order } from '@acme/contracts';
import { api } from '@/lib/api';

async function cancelOrders() {
  'use server';
  const response = await api('/orders/cancel', { method: 'POST' });
  if (response.status === 401) {
    redirect('/sign-in');
  }
  revalidatePath('/orders');
}

async function OrdersList() {
  const response = await api('/orders');
  if (response.status === 401) {
    redirect('/sign-in');
  }
  const orders: Order[] = await response.json();
  return (
    <div>
      <ul>
        {orders.map((order) => (
          <li key={order.id}>
            {order.productId} × {order.quantity} ({order.status})
          </li>
        ))}
      </ul>
      <form action={cancelOrders}>
        <button type="submit">Cancel orders</button>
      </form>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<p>Loading orders...</p>}>
      <OrdersList />
    </Suspense>
  );
}
