import type { DataSource, EntityManager } from 'typeorm';

type EntityClass = new () => object;

export interface MockManager {
  findOne: jest.Mock;
  find: jest.Mock;
  create: jest.Mock;
  save: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
  query: jest.Mock;
}

export interface MockDataSource {
  dataSource: jest.Mocked<DataSource>;
  manager: MockManager;
}

// transaction(cb) runs cb with the same manager the data source exposes, so a
// test sets what each read returns and checks what each write was given. The defaults read
// nothing and write what they get.
export function createMockDataSource(): MockDataSource {
  const manager: MockManager = {
    findOne: jest.fn().mockResolvedValue(null),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn((target: EntityClass, data: object) =>
      Object.assign(new target(), data),
    ),
    save: jest.fn((entity: object) => Promise.resolve(entity)),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
    query: jest.fn().mockResolvedValue([]),
  };

  const dataSource = {
    manager,
    // The isolation level, when given, comes before the callback.
    transaction: jest.fn((...args: [unknown, ...unknown[]]) =>
      (args[args.length - 1] as (m: EntityManager) => Promise<unknown>)(
        manager as unknown as EntityManager,
      ),
    ),
  } as unknown as jest.Mocked<DataSource>;

  return { dataSource, manager };
}

export interface LockTaken {
  method: 'findOne' | 'find';
  entity: string;
  mode: string;
}

// The lock each read asked for, in call order, so a test can check that a
// write locks the trip and with which mode.
export function locksTaken(manager: MockManager): LockTaken[] {
  return (['findOne', 'find'] as const)
    .flatMap((method) =>
      manager[method].mock.calls
        .map(([target, options], index) => ({
          method,
          entity: (target as EntityClass).name,
          lock: (options as { lock?: { mode: string } } | undefined)?.lock,
          order: manager[method].mock.invocationCallOrder[index],
        }))
        .filter((call) => call.lock !== undefined)
        .map((call) => ({ ...call, mode: call.lock!.mode })),
    )
    .sort((a, b) => a.order - b.order)
    .map(({ method, entity, mode }) => ({ method, entity, mode }));
}

// The manager's methods in the order they were called, so a test can check
// that the advisory lock comes before any read.
export function callOrder(manager: MockManager): string[] {
  return (Object.keys(manager) as (keyof MockManager)[])
    .flatMap((method) =>
      manager[method].mock.invocationCallOrder.map((order) => ({
        method,
        order,
      })),
    )
    .sort((a, b) => a.order - b.order)
    .map(({ method }) => method);
}
