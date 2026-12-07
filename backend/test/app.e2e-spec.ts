import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { DatabaseService } from './../src/database.service.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({ query: async () => ({ rows: [], rowCount: 0 }) })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/bulletins (GET)', () => {
    return request(app.getHttpServer())
      .get('/bulletins')
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(Array.isArray(body.data)).toBe(true);
      });
  });

  it('protects daily bulletin publishing', () => {
    return request(app.getHttpServer())
      .post('/admin/bulletins')
      .send({ title: 'Update', summary: 'A short update', body: 'A daily financial update for readers.' })
      .expect(403);
  });

  afterEach(async () => {
    await app.close();
  });
});
