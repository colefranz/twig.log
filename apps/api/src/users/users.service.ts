import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type UpdateTargetsInput } from '@branz/contracts';
import { Repository } from 'typeorm';
import { Person } from '../entities/person.entity.js';

const DEFAULT_TARGETS = {
  targetCalories: 2200,
  targetProtein: 160,
  targetCarbs: 220,
} as const;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(Person)
    private readonly personRepo: Repository<Person>,
  ) {}

  async findAll(): Promise<Person[]> {
    return this.personRepo.find({ order: { name: 'ASC' } });
  }

  async findByName(name: string): Promise<Person | null> {
    const trimmed = name.trim();
    if (!trimmed) {
      return null;
    }
    return this.personRepo
      .createQueryBuilder('person')
      .where('LOWER(person.name) = LOWER(:name)', { name: trimmed })
      .getOne();
  }

  async create(name: string): Promise<Person> {
    const trimmed = name.trim();
    const existing = await this.findByName(trimmed);
    if (existing) {
      throw new ConflictException(`User "${trimmed}" already exists`);
    }

    const person = this.personRepo.create({
      name: trimmed,
      ...DEFAULT_TARGETS,
    });
    return this.personRepo.save(person);
  }

  async updateTargets(
    person: Person,
    input: UpdateTargetsInput,
  ): Promise<Person> {
    person.targetCalories = input.targetCalories;
    person.targetProtein = input.targetProtein;
    person.targetCarbs = input.targetCarbs;
    if (input.macroProfile !== undefined) {
      person.macroProfile = input.macroProfile || null;
    }
    return this.personRepo.save(person);
  }

  async updateMacroProfile(
    person: Person,
    profileText: string,
  ): Promise<Person> {
    person.macroProfile = profileText.trim() || null;
    return this.personRepo.save(person);
  }

  async deletePerson(person: Person): Promise<void> {
    await this.personRepo.delete({ id: person.id });
  }
}
