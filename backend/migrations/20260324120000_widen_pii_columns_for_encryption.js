/**
 * Encrypted payloads (iv:tag:ciphertext hex) exceed VARCHAR limits for name/address.
 * Email columns stay VARCHAR for indexed-style lookups where used.
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('orders', (table) => {
    table.text('customer_name').notNullable().alter();
    table.text('customer_address').notNullable().alter();
  });
  await knex.schema.alterTable('contacts', (table) => {
    table.text('name').notNullable().alter();
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('orders', (table) => {
    table.string('customer_name', 255).notNullable().alter();
    table.string('customer_address', 1024).notNullable().alter();
  });
  await knex.schema.alterTable('contacts', (table) => {
    table.string('name', 255).notNullable().alter();
  });
};
