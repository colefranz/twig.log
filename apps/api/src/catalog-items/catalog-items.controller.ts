import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  toggleFavoriteSchema,
  type CatalogItem,
  type ToggleFavoriteInput,
} from '@branz/contracts';
import { CurrentPerson } from '../auth/current-person.decorator.js';
import { PersonGuard } from '../auth/person.guard.js';
import { type Person } from '../entities/person.entity.js';
import { CatalogItemsService } from './catalog-items.service.js';

@Controller('catalog-items')
@UseGuards(PersonGuard)
export class CatalogItemsController {
  constructor(private readonly catalogItemsService: CatalogItemsService) {}

  @Get()
  findAll(@CurrentPerson() person: Person): Promise<CatalogItem[]> {
    return this.catalogItemsService.findAll(person);
  }

  @Get('chips')
  findChips(@CurrentPerson() person: Person): Promise<CatalogItem[]> {
    return this.catalogItemsService.findChips(person);
  }

  @Patch(':id/favorite')
  setFavorite(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: toggleFavoriteSchema }) body: ToggleFavoriteInput,
  ): Promise<CatalogItem> {
    return this.catalogItemsService.setFavorite(person, id, body.isFavorite);
  }
}
