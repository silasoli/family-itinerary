import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTrips1796484250686 implements MigrationInterface {
  name = 'CreateTrips1796484250686';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "trips" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "destination" character varying(100) NOT NULL, "startDate" date NOT NULL, "endDate" date NOT NULL, "timeZone" character varying(64) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_trips_end_not_before_start" CHECK ("endDate" >= "startDate"), CONSTRAINT "PK_f71c231dee9c05a9522f9e840f5" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "trips"`);
  }
}
