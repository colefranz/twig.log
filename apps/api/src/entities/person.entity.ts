import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('people')
export class Person {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'int' })
  targetCalories: number;

  @Column({ type: 'int' })
  targetProtein: number;

  @Column({ type: 'int' })
  targetCarbs: number;

  @CreateDateColumn()
  createdAt: Date;
}
