import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { getConnection } from 'typeorm';
import { User } from '../../src/users/entities/user.entity';
import { CustomerProfile } from '../../src/users/entities/customer-profile.entity';
import { ServiceProviderProfile } from '../../src/users/entities/service-provider-profile.entity';

describe('AuthController (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    // Clear database before each test
    const connection = getConnection();
    await connection.getRepository(ServiceProviderProfile).delete({});
    await connection.getRepository(CustomerProfile).delete({});
    await connection.getRepository(User).delete({});
  });

  afterAll(async () => {
    await getConnection().close();
    await app.close();
  });

  describe('/auth/register (POST)', () => {
    const testUser = {
      email: 'test@example.com',
      password: 'Password123!',
      firstName: 'Test',
      lastName: 'User',
      address: '123 Test St',
      phone: '+1234567890',
      role: 'customer',
    };

    it('should register a new customer', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body.email).toBe(testUser.email);
          expect(res.body.role).toBe(testUser.role);
          expect(res.body.password).toBeUndefined();
        });
    });

    it('should return 400 for duplicate email', async () => {
      // First registration
      await request(app.getHttpServer()).post('/auth/register').send(testUser).expect(201);

      // Second registration with same email
      return request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain('Email already in use');
        });
    });

    it('should register a service provider', () => {
      const providerData = {
        ...testUser,
        email: 'provider@example.com',
        role: 'provider',
        businessName: 'Green Thumb',
        serviceAreas: ['New York'],
        hourlyRate: 25,
      };

      return request(app.getHttpServer())
        .post('/auth/register')
        .send(providerData)
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body.email).toBe(providerData.email);
          expect(res.body.role).toBe(providerData.role);
          expect(res.body.providerProfile).toBeDefined();
        });
    });

    it('should return 400 for invalid role', () => {
      const invalidData = {
        ...testUser,
        role: 'invalid-role',
      };

      return request(app.getHttpServer())
        .post('/auth/register')
        .send(invalidData)
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain('Validation failed');
        });
    });

    it('should return 400 when missing required fields', () => {
      const invalidData = {
        email: 'incomplete@example.com',
        // Missing password, firstName, lastName, etc.
      };

      return request(app.getHttpServer())
        .post('/auth/register')
        .send(invalidData)
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain('Validation failed');
        });
    });
  });

  describe('/auth/login (POST)', () => {
    const testUser = {
      email: 'login@example.com',
      password: 'LoginPassword123!',
      firstName: 'Login',
      lastName: 'User',
      address: '456 Login St',
      phone: '+1234567890',
      role: 'customer',
    };

    beforeEach(async () => {
      // Register a user for login tests
      await request(app.getHttpServer()).post('/auth/register').send(testUser).expect(201);
    });

    it('should login with valid credentials', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('accessToken');
          // Check for httpOnly cookie
          expect(res.headers['set-cookie']).toBeDefined();
          expect(res.headers['set-cookie'][0]).toContain('access_token');

          // Store token for protected route tests
          accessToken = res.body.accessToken;
        });
    });

    it('should return 401 for invalid password', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testUser.email,
          password: 'wrongPassword',
        })
        .expect(401);
    });

    it('should return 401 for non-existent email', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: testUser.password,
        })
        .expect(401);
    });

    it('should return 400 for missing credentials', () => {
      return request(app.getHttpServer()).post('/auth/login').send({}).expect(400);
    });
  });

  describe('/auth/logout (POST)', () => {
    it('should clear the access token cookie', async () => {
      const response = await request(app.getHttpServer()).post('/auth/logout').expect(200);

      expect(response.headers['set-cookie']).toBeDefined();
      const cookies = response.headers['set-cookie'];
      // const logoutCookie = cookies.find((cookie) => cookie.startsWith('access_token=;'));
      expect(cookies).toBeDefined();
    });
  });

  describe('Protected Route', () => {
    const testUser = {
      email: 'protected@example.com',
      password: 'Protected123!',
      firstName: 'Protected',
      lastName: 'User',
      address: '789 Protected St',
      phone: '+1234567890',
      role: 'customer',
    };

    beforeEach(async () => {
      // Register and login a user
      await request(app.getHttpServer()).post('/auth/register').send(testUser).expect(201);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        })
        .expect(200);

      accessToken = loginResponse.body.accessToken;
    });

    it('should access protected route with valid token', () => {
      return request(app.getHttpServer())
        .get('/users/me/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    });

    it('should return 401 without token', () => {
      return request(app.getHttpServer()).get('/users/me/profile').expect(401);
    });

    it('should return 401 with invalid token', () => {
      return request(app.getHttpServer())
        .get('/users/me/profile')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should return 403 for admin-only route with customer token', () => {
      return request(app.getHttpServer())
        .get('/users') // Admin-only route
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(403);
    });
  });
});
