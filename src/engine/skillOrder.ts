// Repeated orders have a battle-local cursor. The saved plan always retains its first slot.
export class SkillOrder {
  private cursor = 0;
  private plan: number[] | undefined;
  next(queue: number[], repeat: boolean, eligible: (id: number) => boolean) {
    if (this.plan !== queue || !repeat) {
      this.plan = queue;
      this.cursor = 0;
    }
    for (let i = 0; i < queue.length; i++) {
      const index = (this.cursor + i) % queue.length;
      if (eligible(queue[index])) return { id: queue[index], index };
    }
    return null;
  }
  advance(index: number) {
    this.cursor = index + 1;
  }
}
