# Lawn Connect

## Description


## Project setup

```bash
# install deps(requires node 20)
$ yarn install
```

## Prerequisite

```bash
# copy environment variables
$ cp .env.example .env

# start local database with docker
$ docker-compose up -d
```
## Compile and run the project

```bash
# development
$ yarn run start

# watch mode
$ yarn run start:dev

# production mode
$ yarn run start:prod
```

## Run tests

```bash
# unit tests
$ yarn run test:unit

# e2e tests
$ yarn run test:e2e

# test coverage
$ yarn run test:cov
```

# Documentation
- OpenAPI documentation available at `http:localhost:PORT/docs`


## Bookings Features
-  Time Slot Validation: Ensures bookings fit within provider availability
-  Conflict Detection: Prevents double-booking
-  Status Management: Enforces valid state transitions
-  End Time Calculation: Automatically calculates service end time


## Rating Features
-  Booking Validation: Ensures ratings are only for completed bookings owned by the customer
-  Single Rating Constraint: Prevents multiple ratings for the same booking
-  Average Calculation: Computes provider's average rating
-  Relationship Management: Links ratings to customers, providers, and bookings


## Payment Features
-  Secure Webhooks: HMAC signature verification
-  Idempotency: Prevents duplicate payments
-  Status Management: Tracks payment lifecycle
-  Booking Integration: Updates booking status automatically
-  Caching: Stores payment references for verification