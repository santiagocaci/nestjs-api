import {
  Controller,
  Get,
  Post,
  Param,
  ParseIntPipe,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
  ApiParam,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { FilesService } from './files.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/entities/user.entity';

const ALLOWED_MIMETYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
];

@ApiTags('files')
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @ApiOperation({ summary: 'Subir archivo (ADMIN, USER) — máx. 5 MB' })
  @ApiBearerAuth('access-token')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description:
            'Archivo a subir (jpeg, png, gif, webp, pdf — máx. 5 MB)',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description:
      'Archivo subido. Si el contenido ya existe en disco, se reutiliza el archivo físico (deduplicación por hash SHA-256)',
  })
  @ApiResponse({
    status: 400,
    description: 'Tipo de archivo no permitido, tamaño excedido o sin archivo',
  })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.USER)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_, file, cb) => {
        if (ALLOWED_MIMETYPES.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              `File type not allowed. Allowed: ${ALLOWED_MIMETYPES.join(', ')}`,
            ),
            false,
          );
        }
      },
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: User) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }
    return this.filesService.upload(file, user);
  }

  @ApiOperation({
    summary: 'Listar archivos — USER ve los suyos, ADMIN ve todos',
  })
  @ApiBearerAuth('access-token')
  @ApiResponse({ status: 200, description: 'Lista de archivos' })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  @Get()
  @UseGuards(JwtAuthGuard)
  async findAll(@CurrentUser() user: User) {
    if (this.filesService.isAdmin(user)) {
      return this.filesService.findAll();
    }
    return this.filesService.findByUser(user);
  }

  @ApiOperation({ summary: 'Descargar archivo por ID (público)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Archivo descargado' })
  @ApiResponse({ status: 404, description: 'Archivo no encontrado' })
  @Get(':id/download')
  async download(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const filePath = await this.filesService.getFilePath(id);
    res.sendFile(filePath);
  }
}
