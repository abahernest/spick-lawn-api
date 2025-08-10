import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { getConnection } from 'typeorm';
import { User } from '../../src/users/entities/user.entity';
import { CustomerProfile } from '../../src/users/entities/customer-profile.entity';
import { ServiceProviderProfile } from '../../src/users/entities/service-provider-profile.entity';

describe('UsersController (e2e)', () => {
  let app: INestApplication;
  let customerAccessToken: string;
  let providerAccessToken: string;
  let adminAccessToken: string;

  const customerData = {
    email: 'customer@example.com',
    password: 'Customer123!',
    firstName: 'John',
    lastName: 'Customer',
    address: '123 Customer St',
    phone: '+1234567890',
    role: 'customer',
  };

  const providerData = {
    email: 'provider@example.com',
    password: 'Provider123!',
    businessName: 'Green Thumb',
    serviceAreas: ['New York'],
    hourlyRate: 25,
    role: 'provider',
  };

  const adminData = {
    email: 'admin@example.com',
    password: 'Admin123!',
    role: 'admin',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Create test users
    await request(app.getHttpServer()).post('/auth/register').send(customerData).expect(201);

    await request(app.getHttpServer()).post('/auth/register').send(providerData).expect(201);

    await request(app.getHttpServer()).post('/auth/register').send(adminData).expect(201);

    // Login and get tokens
    let loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: customerData.email, password: customerData.password })
      .expect(200);
    customerAccessToken = loginRes.body.accessToken;

    loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: providerData.email, password: providerData.password })
      .expect(200);
    providerAccessToken = loginRes.body.accessToken;

    loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: adminData.email, password: adminData.password })
      .expect(200);
    adminAccessToken = loginRes.body.accessToken;
  });

  beforeEach(async () => {
    // Clear profiles before each test
    const connection = getConnection();
    await connection.getRepository(ServiceProviderProfile).delete({});
    await connection.getRepository(CustomerProfile).delete({});
  });

  afterAll(async () => {
    await getConnection().close();
    await app.close();
  });

  describe('GET /users', () => {
    it('should return all users (admin only)', async () => {
      return request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.length).toBeGreaterThanOrEqual(3);
          expect(res.body.some((u) => u.email === customerData.email)).toBe(true);
        });
    });

    it('should return 403 for non-admin users', async () => {
      return request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(403);
    });
  });

  describe('GET /users/:id', () => {
    it('should return user by ID', async () => {
      // Get customer ID
      const customer = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: customerData.email } });

      return request(app.getHttpServer())
        .get(`/users/${customer?.id}`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.id).toBe(customer?.id);
          expect(res.body.email).toBe(customerData.email);
        });
    });

    it('should return 403 when accessing another user', async () => {
      // Get provider ID
      const provider = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: providerData.email } });

      return request(app.getHttpServer())
        .get(`/users/${provider?.id}`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(403);
    });

    it('should allow admin to access any user', async () => {
      // Get customer ID
      const customer = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: customerData.email } });

      return request(app.getHttpServer())
        .get(`/users/${customer?.id}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);
    });
  });

  describe('PATCH /users/:id', () => {
    it('should update own user', async () => {
      // Get customer ID
      const customer = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: customerData.email } });

      const updateDto = { email: 'updated.customer@example.com' };

      return request(app.getHttpServer())
        .patch(`/users/${customer?.id}`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send(updateDto)
        .expect(200)
        .expect((res) => {
          expect(res.body.email).toBe('updated.customer@example.com');
        });
    });

    it('should return 403 when updating another user', async () => {
      // Get provider ID
      const provider = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: providerData.email } });

      return request(app.getHttpServer())
        .patch(`/users/${provider?.id}`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({ email: 'hacked@example.com' })
        .expect(403);
    });
  });

  describe('DELETE /users/:id', () => {
    it('should delete user (admin only)', async () => {
      // Create a temporary user to delete
      const tempUser = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'temp@example.com',
          password: 'Temp123!',
          role: 'customer',
        })
        .expect(201);

      const userId = tempUser.body.id;

      return request(app.getHttpServer())
        .delete(`/users/${userId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(204);
    });

    it('should return 403 for non-admin users', async () => {
      return request(app.getHttpServer())
        .delete('/users/1')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(403);
    });
  });

  describe('Profile management', () => {
    it('should create customer profile', async () => {
      // Get customer ID
      const customer = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: customerData.email } });

      const profileDto = {
        firstName: 'John',
        lastName: 'Customer',
        address: '123 Customer St',
        phone: '+1234567890',
      };

      return request(app.getHttpServer())
        .post(`/users/${customer?.id}/customer-profile`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send(profileDto)
        .expect(201)
        .expect((res) => {
          expect(res.body.firstName).toBe('John');
          expect(res.body.lastName).toBe('Customer');
        });
    });

    it('should create provider profile', async () => {
      // Get provider ID
      const provider = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: providerData.email } });

      const profileDto = {
        businessName: 'Green Thumb',
        serviceAreas: ['New York'],
        hourlyRate: 25,
      };

      return request(app.getHttpServer())
        .post(`/users/${provider?.id}/provider-profile`)
        .set('Authorization', `Bearer ${providerAccessToken}`)
        .send(profileDto)
        .expect(201)
        .expect((res) => {
          expect(res.body.businessName).toBe('Green Thumb');
          expect(res.body.hourlyRate).toBe(25);
        });
    });

    it('should return 403 when creating profile for another user', async () => {
      // Get customer ID
      const customer = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: customerData.email } });

      return request(app.getHttpServer())
        .post(`/users/${customer?.id}/customer-profile`)
        .set('Authorization', `Bearer ${providerAccessToken}`)
        .send({})
        .expect(403);
    });

    it('should get current user profile', async () => {
      return request(app.getHttpServer())
        .get('/users/me/profile')
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.email).toBe(customerData.email);
          expect(res.body.customerProfile).toBeDefined();
        });
    });

    it('should update existing customer profile', async () => {
      // First create profile
      const customer = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: customerData.email }, relations: ['customerProfile'] });

      if (!customer?.customerProfile) {
        await getConnection().getRepository(CustomerProfile).save({
          user: customer!,
          firstName: 'Initial',
          lastName: 'Name',
          address: 'Initial Address',
          phone: '+0000000000',
        });
      }

      const updateDto = { address: '456 Updated St' };

      return request(app.getHttpServer())
        .post(`/users/${customer?.id}/customer-profile`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send(updateDto)
        .expect(201)
        .expect((res) => {
          expect(res.body.address).toBe('456 Updated St');
        });
    });
  });

  describe('Role enforcement', () => {
    it('should prevent customer from creating provider profile', async () => {
      // Get customer ID
      const customer = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: customerData.email } });

      return request(app.getHttpServer())
        .post(`/users/${customer?.id}/provider-profile`)
        .set('Authorization', `Bearer ${customerAccessToken}`)
        .send({ businessName: 'Should Fail' })
        .expect(403);
    });

    it('should prevent provider from creating customer profile', async () => {
      // Get provider ID
      const provider = await getConnection()
        .getRepository(User)
        .findOne({ where: { email: providerData.email } });

      return request(app.getHttpServer())
        .post(`/users/${provider?.id}/customer-profile`)
        .set('Authorization', `Bearer ${providerAccessToken}`)
        .send({ firstName: 'Should Fail' })
        .expect(403);
    });
  });
});
