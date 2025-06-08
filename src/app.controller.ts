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
        // nazwy 0.jpg,1.jpg,2.jpg
        const index = file.originalname.split('.')[0]; // z nazwy z frontend, np '0.jpg'
        cb(null, `${index}.jpg`);
      },
    }),
  }))
  async uploadFiles(@UploadedFiles() files: { photos?: Multer.File[] }) {
    const savedFiles = files.photos?.map(f => f.filename) || [];
    console.log('Zapisane pliki:', savedFiles);

    const collageHtml = await this.appService.renderCollage(savedFiles);

    // Generate PDF from HTML
    const pdfPath = path.join('uploads', 'collage.pdf');

    // If collage exists, replace it
    if (fs.existsSync(pdfPath)) {
      fs.unlinkSync(pdfPath);
    }

    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.setContent(collageHtml, { waitUntil: 'networkidle0' });
    await page.pdf({ path: pdfPath, format: 'A4' });
    await browser.close();

    var Printer = require('node-printer');
    var printer = new Printer('L365-USB');

    var options = {
        media: 'Custom.50x50mm',
        n: 1
    };

    var fileBuffer = fs.readFileSync('uploads/collage.pdf');
    var jobFromBuffer = printer.printBuffer(fileBuffer, options); 


    return { savedFiles, collageHtml, pdfPath };
  }
}
