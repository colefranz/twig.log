import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  createCatalogItemSchema,
  toggleFavoriteSchema,
  updateCatalogItemSchema,
  type CatalogItem,
  type CreateCatalogItemInput,
  type ToggleFavoriteInput,
  type UpdateCatalogItemInput,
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

  @Post()
  create(
    @CurrentPerson() person: Person,
    @Body({ schema: createCatalogItemSchema }) body: CreateCatalogItemInput,
  ): Promise<CatalogItem> {
    return this.catalogItemsService.create(person, body);
  }

  @Patch(':id/favorite')
  setFavorite(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: toggleFavoriteSchema }) body: ToggleFavoriteInput,
  ): Promise<CatalogItem> {
    return this.catalogItemsService.setFavorite(person, id, body.isFavorite);
  }

  @Patch(':id')
  update(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateCatalogItemSchema }) body: UpdateCatalogItemInput,
  ): Promise<CatalogItem> {
    return this.catalogItemsService.update(person, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentPerson() person: Person,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.catalogItemsService.delete(person, id);
  }
}
