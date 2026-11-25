import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { MealEntry } from './meal-entry.entity.js';
import { Recipe } from './recipe.entity.js';

@Entity('people')
export class Person {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', unique: true })
  name: string;

  @Column({ type: 'int' })
  targetCalories: number;

  @Column({ type: 'int' })
  targetProtein: number;

  @Column({ type: 'int' })
  targetCarbs: number;

  @OneToMany(() => Recipe, (recipe) => recipe.person)
  recipes: Recipe[];

  @OneToMany(() => MealEntry, (entry) => entry.person)
  mealEntries: MealEntry[];

  @CreateDateColumn()
  createdAt: Date;
}
