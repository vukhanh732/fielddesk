import { create, db } from '../src/server/store'
create()
  .then(() => console.log('Created isolated 24-hour fixture'))
  .finally(() => db.$disconnect())
