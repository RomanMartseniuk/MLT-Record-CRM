import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { LocalStatus, PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// All statuses from RO App (group in the comment is the RO App status group).
// `raw` is the RO App name as-is, spelling included ("Гарантія" is Ukrainian there).
// `local: null` = not mapped yet; decide the mapping before relying on it.
const STATUS_MAPPINGS: {
  raw: string;
  local: LocalStatus | null;
  label: string;
}[] = [
  // Новые
  {
    raw: 'Принят в ремонт',
    local: LocalStatus.IN_QUEUE,
    label: 'Прийнято в ремонт',
  },
  {
    raw: 'На диагностике',
    local: LocalStatus.IN_QUEUE,
    label: 'На діагностиці',
  },
  { raw: 'Найти на сц', local: LocalStatus.IN_QUEUE, label: 'Знайти на СЦ' },
  // В работе
  {
    raw: 'В процессе ремонта',
    local: LocalStatus.IN_WORK,
    label: 'У процесі ремонту',
  },
  { raw: 'Гарантія', local: LocalStatus.IN_WORK, label: 'Гарантія' },
  // Отложенные
  { raw: 'На согласовании', local: null, label: 'На погодженні' },
  { raw: 'Очікує запчастину', local: null, label: 'Очікує запчастину' },
  { raw: 'Выдать без ремонта', local: null, label: 'Видати без ремонту' },
  { raw: 'Согласовать', local: null, label: 'Погодити' },
  // Доставка
  { raw: 'Доставка', local: null, label: 'Доставка' },
  // Готовые
  { raw: 'Готов', local: LocalStatus.DONE, label: 'Готово' },
  // Закрытые успешно
  { raw: 'Выдан', local: LocalStatus.CLOSED, label: 'Видано' },
  { raw: 'Переведен в доноры', local: null, label: 'Переведено в донори' },
  // Закрытые неуспешно
  { raw: 'Выдан без ремонта', local: null, label: 'Видано без ремонту' },
  { raw: 'Не подлежит ремонту', local: null, label: 'Не підлягає ремонту' },
];

const ORDER_TYPES = [
  { roAppId: '329994', name: 'Виїзне' },
  { roAppId: '329993', name: 'Гарантійне' },
  { roAppId: '329992', name: 'Платне' }, // RO App title: "Платный"
];

async function main() {
  await prisma.counter.upsert({
    where: { key: 'purchase' },
    update: {},
    create: { key: 'purchase', value: 0 },
  });

  for (const s of STATUS_MAPPINGS) {
    await prisma.statusMapping.upsert({
      where: { raw: s.raw },
      update: { local: s.local, label: s.label },
      create: s,
    });
  }

  for (const t of ORDER_TYPES) {
    await prisma.orderType.upsert({
      where: { roAppId: t.roAppId },
      update: { name: t.name },
      create: t,
    });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
