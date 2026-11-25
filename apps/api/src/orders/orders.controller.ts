import { Controller, Get, Post } from '@nestjs/common';
import { type Order } from '@acme/contracts';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  findAll(): Promise<Order[]> {
    return this.ordersService.findAll();
  }

  @Post('cancel')
  cancel(): Promise<Order[]> {
    return this.ordersService.cancel();
  }
}
