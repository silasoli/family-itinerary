import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAppointments1796489865996 implements MigrationInterface {
  name = 'CreateAppointments1796489865996';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "appointments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tripId" uuid NOT NULL, "type" character varying(20) NOT NULL, "title" character varying(100) NOT NULL, "startDate" date NOT NULL, "startTime" TIME(0) NOT NULL, "endDate" date NOT NULL, "endTime" TIME(0) NOT NULL, "place" character varying(150), "address" character varying(200), "bookingCode" character varying(100), "notes" character varying(2000), "link" character varying(2000), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_appointments_end_after_start" CHECK (("endDate" + "endTime") > ("startDate" + "startTime")), CONSTRAINT "PK_4a437a9a27e948726b8bb3e36ad" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_664f1c86c7f640771e7a4f548c" ON "appointments" ("tripId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "appointments" ADD CONSTRAINT "FK_664f1c86c7f640771e7a4f548c1" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "appointments" DROP CONSTRAINT "FK_664f1c86c7f640771e7a4f548c1"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_664f1c86c7f640771e7a4f548c"`,
    );
    await queryRunner.query(`DROP TABLE "appointments"`);
  }
}
