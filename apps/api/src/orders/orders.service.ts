import { Injectable } from '@nestjs/common';
import { type Order } from '@acme/contracts';

@Injectable()
export class OrdersService {
  private orders: Order[] = [
    { id: '1', productId: 'coffee', quantity: 2, status: 'pending' },
  ];

  async findAll(): Promise<Order[]> {
    return this.orders;
  }

  async cancel(): Promise<Order[]> {
    this.orders = [];
    return this.orders;
  }
}
