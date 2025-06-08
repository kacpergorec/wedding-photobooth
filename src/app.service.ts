import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';

@Injectable()
export class AppService {
  async renderCollage(images: string[]): Promise<string> {
    // Read each image file as a base64 data URL
    const projectDir = path.join(__dirname, '..');
    const uploadsDir = path.join(projectDir, 'uploads');
    const imageBlobs = images.map((imgPath) => {
      // Always resolve from uploads directory
      const absPath = path.isAbsolute(imgPath)
        ? imgPath
        : path.join(uploadsDir, imgPath);
      const fileExt = path.extname(absPath).substring(1); // e.g., 'jpg'
      const fileData = fs.readFileSync(absPath);
      const base64 = fileData.toString('base64');
      return `data:image/${fileExt};base64,${base64}`; 
    });

    const templatePath = path.join(projectDir, 'views', 'collage.hbs');
    const templateSource = fs.readFileSync(templatePath, 'utf-8');
    const template = Handlebars.compile(templateSource);

    const html = template({ images: imageBlobs });
    return html;
  }
}
