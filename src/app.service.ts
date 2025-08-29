import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';
import * as puppeteer from 'puppeteer';
const Printer = require('node-printer');

@Injectable()
export class AppService {
  private readonly uploadsDir = path.join(__dirname, '..', 'uploads');
  private readonly collagePdfPath = path.join(this.uploadsDir, 'collage.pdf');
  private readonly templatePath = path.join(__dirname, '..', 'views', 'collage.hbs');
  private readonly printerName = 'L365-USB';
  private readonly mediaSize = 'Custom.100x148mm';

  /**
   * Renders collage HTML using Handlebars template and base64 images
   * @param images array of filenames (e.g. ['0.jpg', '1.jpg'])
   * @returns compiled HTML string
   */
  async renderCollage(images: string[]): Promise<string> {
    const imageBlobs = images.map((imgPath) => {
      const absPath = path.isAbsolute(imgPath)
        ? imgPath
        : path.join(this.uploadsDir, imgPath);
      const fileExt = path.extname(absPath).substring(1);
      const fileData = fs.readFileSync(absPath);
      const base64 = fileData.toString('base64');
      return `data:image/${fileExt};base64,${base64}`;
    });

    const fontPath = path.join(__dirname, '..', 'public', 'fonts', 'handwritten.ttf');
    const fontB64 = fs.readFileSync(fontPath).toString('base64');
    const time = new Date().toTimeString().split(' ')[0].slice(0, 5);

    const templateSource = fs.readFileSync(this.templatePath, 'utf-8');
    const template = Handlebars.compile(templateSource);

    return template({ images: imageBlobs, font: fontB64, time });
  }

  /**
   * Generates a PDF file from given HTML string
   * @param html HTML content to render
   * @returns absolute path to saved PDF
   */
  async generatePdf(html: string): Promise<string> {
    if (fs.existsSync(this.collagePdfPath)) {
      fs.unlinkSync(this.collagePdfPath);
    }

    const browser = await puppeteer.launch({
      args: [
        '--no-sandbox',
        '--disable-web-security'
      ]
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    //postcard format 148mm x 100mm
    await page.pdf({ path: this.collagePdfPath, width: '148mm', height: '100mm', printBackground: true });
    await browser.close();

    return this.collagePdfPath;
  }

  /**
   * Sends the generated PDF to a connected printer
   * @param pdfPath absolute path to the PDF file
   */
  async printPdf(pdfPath: string): Promise<void> {
    const printer = new Printer(this.printerName);
    const fileBuffer = fs.readFileSync(pdfPath);

    printer.printBuffer(fileBuffer, {
      media: this.mediaSize,
      n: 1,
    });
  }

  /**
   * Full pipeline: render collage, generate PDF, and print it
   * @param filenames array of image filenames uploaded
   * @returns object with filenames, generated HTML, and PDF path
   */
  async processUploadAndPrint(filenames: string[]) {
    const html = await this.renderCollage(filenames);
    const pdfPath = await this.generatePdf(html);
    // await this.printPdf(pdfPath);
    await this.archiveSession(filenames);

    return {
      savedFiles: filenames,
      collageHtml: html,
      pdfPath,
    };
  }

  /**
   * Archives the session by copying images and PDF to a timestamped folder
   * @param filenames array of image filenames uploaded
   * @returns path to the created archive folder
   */
  async archiveSession(filenames: string[]): Promise<string> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sessionDir = path.join(this.uploadsDir, 'archive', timestamp);
    fs.mkdirSync(sessionDir, { recursive: true });

    filenames.forEach((filename) => {
      const srcPath = path.join(this.uploadsDir, filename);
      const destPath = path.join(sessionDir, filename);
      fs.copyFileSync(srcPath, destPath);
    });
    const collageSrcPath = this.collagePdfPath;
    const collageDestPath = path.join(sessionDir, 'collage.pdf');
    fs.copyFileSync(collageSrcPath, collageDestPath);

    return sessionDir;
  }
}
