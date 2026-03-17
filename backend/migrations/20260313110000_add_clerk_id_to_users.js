exports.up = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.string('clerk_id', 255).nullable().unique().after('email');
  });
};

exports.down = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.dropColumn('clerk_id');
  });
};

