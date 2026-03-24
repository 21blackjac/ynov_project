exports.up = function (knex) {
  return knex.schema.createTable('user_cart_items', (table) => {
    table.increments('id').primary();
    table
      .integer('user_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table
      .integer('product_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('products')
      .onDelete('CASCADE');
    table.integer('quantity').unsigned().notNullable();
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.unique(['user_id', 'product_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('user_cart_items');
};
