import { getMetadataArgsStorage } from 'typeorm';
import { Appointment } from '../../../../src/appointments/entities/appointment.entity';
import { Trip } from '../../../../src/trips/entities/trip.entity';

// The entity is what `migration generate` reads, so these checks guard the
// table the migration freezes (data-model.md).
const storage = getMetadataArgsStorage();
const ofAppointment = <T extends { target: unknown }>(items: T[]) =>
  items.filter((item) => item.target === Appointment);

function columnOptions(propertyName: string) {
  const column = ofAppointment(storage.columns).find(
    (item) => item.propertyName === propertyName,
  );
  if (!column) throw new Error(`no column ${propertyName}`);
  return { mode: column.mode, ...column.options };
}

describe('[UNIT] Appointment entity', () => {
  it('maps to the appointments table', () => {
    expect(ofAppointment(storage.tables).map((table) => table.name)).toEqual([
      'appointments',
    ]);
  });

  it('has a uuid primary key', () => {
    expect(columnOptions('id')).toMatchObject({ type: 'uuid', primary: true });
  });

  it.each([
    ['tripId', { type: 'uuid' }],
    ['type', { type: 'varchar', length: 20 }],
    ['title', { type: 'varchar', length: 100 }],
    ['startDate', { type: 'date' }],
    ['startTime', { type: 'time', precision: 0 }],
    ['endDate', { type: 'date' }],
    ['endTime', { type: 'time', precision: 0 }],
  ])('has the required column %s', (propertyName, expected) => {
    const options = columnOptions(propertyName);

    expect(options).toMatchObject(expected);
    expect(options.nullable).toBeFalsy();
  });

  it.each([
    ['place', 150],
    ['address', 200],
    ['bookingCode', 100],
    ['notes', 2000],
    ['link', 2000],
  ])(
    'has the optional column %s of up to %i characters',
    (propertyName, length) => {
      expect(columnOptions(propertyName)).toMatchObject({
        type: 'varchar',
        length,
        nullable: true,
      });
    },
  );

  it.each([
    ['createdAt', 'createDate'],
    ['updatedAt', 'updateDate'],
  ])('records %s as an instant', (propertyName, mode) => {
    expect(columnOptions(propertyName)).toMatchObject({
      mode,
      type: 'timestamptz',
    });
  });

  it('belongs to a trip and is deleted with it', () => {
    const [relation] = ofAppointment(storage.relations);

    expect(relation).toMatchObject({
      propertyName: 'trip',
      relationType: 'many-to-one',
      options: expect.objectContaining({ onDelete: 'CASCADE' }),
    });
    expect((relation.type as () => unknown)()).toBe(Trip);
    expect(ofAppointment(storage.joinColumns)).toEqual([
      expect.objectContaining({ propertyName: 'trip', name: 'tripId' }),
    ]);
  });

  it('indexes the trip id', () => {
    expect(ofAppointment(storage.indices)).toEqual([
      expect.objectContaining({ columns: ['tripId'] }),
    ]);
  });

  it('checks that the end is after the start', () => {
    expect(ofAppointment(storage.checks)).toEqual([
      expect.objectContaining({
        name: 'CHK_appointments_end_after_start',
        expression: '("endDate" + "endTime") > ("startDate" + "startTime")',
      }),
    ]);
  });
});
