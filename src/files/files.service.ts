import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash } from 'crypto';
import { extname, join } from 'path';
import { promises as fs } from 'fs';
import { v4 as uuid } from 'uuid';
import { File } from './entities/file.entity';
import { User } from '../users/entities/user.entity';
import { Role } from '../common/enums/role.enum';

@Injectable()
export class FilesService {
  constructor(
    @InjectRepository(File)
    private readonly fileRepository: Repository<File>,
  ) {}

  async upload(file: Express.Multer.File, user: User): Promise<File> {
    const hash = createHash('sha256').update(file.buffer).digest('hex');

    const existing = await this.fileRepository.findOne({ where: { hash } });

    let storedFilename: string;

    if (existing) {
      storedFilename = existing.storedFilename;
    } else {
      storedFilename = `${uuid()}${extname(file.originalname)}`;
      const uploadsDir = join(process.cwd(), 'uploads');
      await fs.mkdir(uploadsDir, { recursive: true });
      await fs.writeFile(join(uploadsDir, storedFilename), file.buffer);
    }

    const record = this.fileRepository.create({
      originalName: file.originalname,
      storedFilename,
      hash,
      mimetype: file.mimetype,
      size: file.size,
      uploadedBy: user,
    });

    return this.fileRepository.save(record);
  }

  async findByUser(user: User): Promise<File[]> {
    return this.fileRepository.find({
      where: { uploadedBy: { id: user.id } },
      order: { createdAt: 'DESC' },
    });
  }

  async findAll(): Promise<File[]> {
    return this.fileRepository.find({ order: { createdAt: 'DESC' } });
  }

  async getFilePath(id: number): Promise<string> {
    const file = await this.fileRepository.findOne({ where: { id } });
    if (!file) {
      throw new NotFoundException(`File #${id} not found`);
    }
    return join(process.cwd(), 'uploads', file.storedFilename);
  }

  isAdmin(user: User): boolean {
    return user.roles?.some((r) => r.name === Role.ADMIN) ?? false;
  }
}
