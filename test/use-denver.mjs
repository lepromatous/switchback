// Tests always run against the finished Denver example, so changing your own community's files can't break them.
import { registerHooks } from 'node:module';

const COMMUNITY = /\/public\/(\w+\/)?community\//;
const denver = new URL('../examples/denver/', import.meta.url);
registerHooks({
  resolve(asked, context, next) {
    const found = next(asked, context);
    if (!COMMUNITY.test(found.url)) return found;
    return next(new URL(found.url.split('/community/')[1], denver).href, context);
  },
});
