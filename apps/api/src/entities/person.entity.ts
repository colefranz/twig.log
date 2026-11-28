import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { LogEntry } from './log-entry.entity.js';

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

  @OneToMany(() => LogEntry, (entry) => entry.person)
  logEntries: Relation<LogEntry[]>;

  @CreateDateColumn()
  createdAt: Date;
}
