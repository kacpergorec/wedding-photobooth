import { Controller, Get, Post, UploadedFiles, UseInterceptors, Res } from '@nestjs/common';
import { AppService } from './app.service';
import { Response } from 'express';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage, Multer } from 'multer';
import { extname } from 'path';
import * as fs from 'fs';
import * as path from 'path';
import * as puppeteer from 'puppeteer';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) { }

  @Get()
  renderHome(@Res() res: Response) {
    res.render('home', { title: 'Moja strona' });
  }

  @Post('upload')
  @UseInterceptors(FileFieldsInterceptor([
    { name: 'photos', maxCount: 3 },
  ], {
    storage: diskStorage({
      destination: './uploads',
      filename: (req, file, cb) => {
        const index = file.originalname.split('.')[0];
        cb(null, `${index}.jpg`);
      },
    }),
  }))
  async uploadFiles(@UploadedFiles() files: { photos?: Multer.File[] }) {
    const savedFiles = files.photos?.map(f => f.filename) || [];
    return this.appService.processUploadAndPrint(savedFiles);
  }
}
