exports.up = function (knex) {
  return knex.schema.createTable('orders', (table) => {
    table.increments('id').primary();
    table
      .integer('user_id')
      .unsigned()
      .nullable()
      .references('id')
      .inTable('users')
      .onDelete('SET NULL');
    table.decimal('total_amount', 12, 2).notNullable();
    table.string('status', 50).notNullable().defaultTo('paid');
    table.string('customer_name', 255).notNullable();
    table.string('customer_email', 255).notNullable();
    table.string('customer_address', 1024).notNullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('orders');
};
