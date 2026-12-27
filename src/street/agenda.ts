interface Task {
  left: number;
  readonly run: () => void;
}

/** 過一下子才發生的事。跟著遊戲時間走，手機卡住也不會對不上動作 */
export class Agenda {
  private readonly tasks: Task[] = [];

  after(seconds: number, run: () => void): void {
    this.tasks.push({ left: seconds, run });
  }

  update(dt: number): void {
    for (const task of this.tasks) task.left -= dt;
    const due = this.tasks.filter(({ left }) => left <= 0);
    for (const task of due) this.tasks.splice(this.tasks.indexOf(task), 1);
    for (const { run } of due) run();
  }
}
