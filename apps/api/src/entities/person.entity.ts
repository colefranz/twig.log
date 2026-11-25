import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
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

  @Column({ type: 'text', nullable: true })
  macroProfile: string | null;

  @OneToMany(() => Recipe, (recipe) => recipe.person)
  recipes: Relation<Recipe[]>;

  @OneToMany(() => MealEntry, (entry) => entry.person)
  mealEntries: Relation<MealEntry[]>;

  @CreateDateColumn()
  createdAt: Date;
}
