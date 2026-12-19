import { db } from './store'
export function purgeExpired() {
  return db.sandbox.deleteMany({ where: { expires: { lt: new Date() } } })
}
