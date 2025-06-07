import { Controller, Get, Res } from '@nestjs/common';
import { AppService } from './app.service';
import { Response } from 'express';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) { }

  @Get()
  renderHome(@Res() res: Response) {
    res.render('home', { title: 'Moja strona' });
  }
}
