import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Person } from './person.entity.js';

@Entity('meal_entries')
export class MealEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  personId: string;

  @ManyToOne(() => Person, (person) => person.mealEntries, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'personId' })
  person: Relation<Person>;

  @Column({ type: 'date' })
  loggedDate: string;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'int' })
  calories: number;

  @Column({ type: 'int' })
  protein: number;

  @Column({ type: 'int' })
  carbs: number;

  @CreateDateColumn()
  createdAt: Date;
}
