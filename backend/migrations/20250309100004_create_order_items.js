exports.up = function (knex) {
  return knex.schema.createTable('order_items', (table) => {
    table.increments('id').primary();
    table
      .integer('order_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('orders')
      .onDelete('CASCADE');
    table
      .integer('product_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('products')
      .onDelete('RESTRICT');
    table.integer('quantity').unsigned().notNullable();
    table.decimal('unit_price', 10, 2).notNullable();
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('order_items');
};
