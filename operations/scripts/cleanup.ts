import { purgeExpired } from '../src/server/maintenance'
import { db } from '../src/server/store'
purgeExpired()
  .then(({ count }) => console.log(count, 'expired sandboxes removed'))
  .finally(() => db.$disconnect())
