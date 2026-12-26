export type Shelf = 'sounds' | 'voices';
/** 名字對到 [從哪裡開始, 多長, 幾秒] */
type Index = Readonly<Record<string, readonly number[]>>;

/** 同一類的聲音接在同一個檔案裡，要用哪一段才切哪一段。語音比較大，開始玩了才下載 */
export class Clips {
  private readonly files = new Map<Shelf, Promise<ArrayBuffer>>();

  constructor(
    private readonly index: Readonly<Record<Shelf, Index>>,
    private readonly fetchFile: (shelf: Shelf) => Promise<ArrayBuffer>,
  ) {}

  /** 這段有幾秒；沒有這段就是 null */
  seconds(name: string): number | null {
    return this.find(name)?.[1][2] ?? null;
  }

  /** 壓縮過的那一段，還要解碼才能播 */
  async cut(name: string): Promise<ArrayBuffer | null> {
    const found = this.find(name);
    if (!found) return null;
    const [shelf, [at = 0, length = 0]] = found;
    const file = await this.open(shelf);
    return file.slice(at, at + length);
  }

  /** 先下載；沒網路就算了，下次要用再試 */
  async open(shelf: Shelf): Promise<ArrayBuffer> {
    const file = this.files.get(shelf) ?? this.fetchFile(shelf);
    this.files.set(shelf, file);
    try {
      return await file;
    } catch (error) {
      this.files.delete(shelf);
      throw error;
    }
  }

  private find(name: string): readonly [Shelf, readonly number[]] | null {
    for (const shelf of ['sounds', 'voices'] as const) {
      const entry = this.index[shelf][name];
      if (entry) return [shelf, entry];
    }
    return null;
  }
}
