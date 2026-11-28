import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Person } from './person.entity.js';

@Entity('catalog_items')
@Index(['personId', 'normalizedName'], { unique: true })
export class CatalogItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  personId: string;

  @ManyToOne(() => Person, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'personId' })
  person: Relation<Person>;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar' })
  normalizedName: string;

  @Column({ type: 'int' })
  calories: number;

  @Column({ type: 'int' })
  protein: number;

  @Column({ type: 'int' })
  carbs: number;

  @Column({ type: 'boolean', default: false })
  isFavorite: boolean;

  @Column({ type: 'int', default: 1 })
  logCount: number;

  @Column({ type: 'timestamptz' })
  lastLoggedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
