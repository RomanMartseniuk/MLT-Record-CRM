/**
 * API-контракт сервера: типы сущностей, константы и форма результата.
 *
 * Это формы данных, которые ходят между интерфейсом и сервером. Они
 * описывают только бизнес-данные и не зависят от того, как данные хранятся.
 *
 * Деньги всегда в целых копейках, в полях с именем `*Kop`.
 * Даты — строки ISO 8601.
 *
 * СЕРВЕРНАЯ КОПИЯ. Начиналась как копия `client/src/api/contract` и приведена
 * к `prisma/schema.prisma` (см. docs/07-client-changes.md). От клиентского
 * контракта она отличается намеренно, клиент подтянется позже.
 */

export * from './users.js';
export * from './ro-app.js';
export * from './catalog.js';
export * from './purchases.js';
export * from './warehouse.js';
export * from './allocations.js';
export * from './audit.js';
export * from './integration.js';
export * from './constants.js';
export * from './result.js';
