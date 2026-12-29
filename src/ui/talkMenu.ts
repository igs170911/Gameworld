import { button, find, make } from './dom';

export interface TalkChoice {
  readonly label: string;
  readonly choose: () => void;
}
interface Controls {
  /** 還有下一頁才有 */
  readonly more?: () => void;
  /** 「下一頁」的字；沒寫就是跟人聊天 */
  readonly next?: string;
  readonly close: () => void;
}

export function showTalk(
  title: string,
  choices: readonly TalkChoice[],
  { more, next, close }: Controls,
): void {
  const node = find('talk');
  const list = choices.map(({ label, choose }) => button(label, 'btn', choose));
  node.replaceChildren(
    make('header', {}, [
      make('b', { text: title }),
      ...(more ? [button(next ?? '換話題', 'quiet', more)] : []),
      button(more && !next ? '不聊了' : '算了', 'quiet', close),
    ]),
    make('div', { className: 'choices' }, list),
  );
  node.hidden = false;
}

export function closeTalk(): void {
  find('talk').hidden = true;
}

/** 選了就收起選單，再做事 */
export const choice = (label: string, act: () => void): TalkChoice => ({
  label,
  choose: () => {
    closeTalk();
    act();
  },
});
