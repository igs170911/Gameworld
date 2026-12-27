import { Agenda } from '../street/agenda';
import type { Nature } from '../street/temper';
import { Arsenal } from './arsenal';
import type { Who } from './cast';
import { Folk } from './folk';
import { Hands } from './hands';
import type { Home } from './home';
import { Figure } from './people/figure';
import type { Files } from './people/model';
import type { Presence } from './presence';
import { Props } from './props/props';
import { Scuffle } from './scuffle';

const NATURES: Partial<Record<Who, Nature>> = {
  uncle: 'brave',
  grandma: 'thrower',
  cousin: 'timid',
};

/** 家人的檔案；客廳還在載的時候就先下載，不要一個等一個 */
export async function fetchTeam(): Promise<void> {
  await Promise.all([import('./people/model'), import('./people/crowd'), import('./people/moves')]);
}

async function recruit({ actor: { name } }: Folk, { surroundings }: Home): Promise<Figure> {
  const [{ loadFigure }, { CROWD }] = await Promise.all([
    import('./people/model'),
    import('./people/crowd'),
  ]);
  const crowd: Partial<Record<Who, Files>> = CROWD;
  const files = crowd[name];
  if (!files) throw new Error(`家裡沒有 ${name} 這個人`);
  return new Figure(await loadFigure(files, surroundings));
}

/** 客廳裡的三個家人，和屋裡能飛的東西 */
export function gatherFamily(home: Home, me: Presence): { scuffle: Scuffle; arsenal: Arsenal } {
  const [props, agenda] = [new Props(), new Agenda()];
  const hands = new Hands(props, me);
  const arsenal = new Arsenal({ home, props, hands, agenda });
  const folk = home.actors.map((actor) => new Folk(actor, NATURES[actor.name] ?? 'timid'));
  for (const { target } of folk) home.group.add(target);
  const recruiting = (who: Folk): Promise<Figure> => recruit(who, home);
  const team = { me, folk, props, hands, agenda, stock: arsenal, recruit: recruiting };
  return { scuffle: new Scuffle(team), arsenal };
}
