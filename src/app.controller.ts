import { Controller, Get, Post, UploadedFiles, UseInterceptors, Res } from '@nestjs/common';
import { AppService } from './app.service';
import { Response } from 'express';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage, Multer } from 'multer';
import * as fs from 'fs';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) { }

  @Get()
  renderHome(@Res() res: Response) {
    res.render('home');
  }

  @Post('upload')
  @UseInterceptors(FileFieldsInterceptor([
    { name: 'photos', maxCount: 3 },
  ], {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const uploadPath = './uploads';
        if (!fs.existsSync(uploadPath)) {
          fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
      },
      filename: (req, file, cb) => {
        const index = file.originalname.split('.')[0];
        cb(null, `${index}.jpg`);
      },
    }),
  }))
  async uploadFiles(@UploadedFiles() files: { photos?: Multer.File[] }) {
    const savedFiles = files.photos?.map(f => f.filename) || [];
    console.log('Uploaded files:', savedFiles);
    return this.appService.processUploadAndPrint(savedFiles);
  }

  @Get('preview')
  previewImages(@Res() res: Response) {
    const images = [0, 1, 2].map(i => `../uploads/${i}.jpg`);

    this.appService.renderCollage(images).then(html => {
      res.send(html);
    });

  }
}
