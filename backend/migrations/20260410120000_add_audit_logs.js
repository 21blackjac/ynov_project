exports.up = async function (knex) {
  const has = await knex.schema.hasTable('audit_logs');
  if (has) return;
  await knex.schema.createTable('audit_logs', (table) => {
    table.increments('id').primary();
    table.integer('actor_user_id').unsigned().nullable();
    table.foreign('actor_user_id').references('id').inTable('users').onDelete('SET NULL');
    table.string('action', 128).notNullable();
    table.string('resource_type', 64).notNullable();
    table.integer('resource_id').unsigned().nullable();
    table.text('metadata').nullable();
    table.string('ip', 45).nullable();
    table.string('user_agent', 512).nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.index(['resource_type', 'resource_id']);
    table.index(['actor_user_id', 'created_at']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('audit_logs');
};
