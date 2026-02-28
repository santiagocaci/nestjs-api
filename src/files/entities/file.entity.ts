import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('files')
export class File {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  originalName: string;

  @Column()
  storedFilename: string;

  @Column()
  hash: string;

  @Column()
  mimetype: string;

  @Column()
  size: number;

  @ManyToOne(() => User, { nullable: true, eager: true })
  uploadedBy: User;

  @CreateDateColumn()
  createdAt: Date;
}
